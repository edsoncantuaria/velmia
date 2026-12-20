import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { billBalance, billStatus, hasConflict, splitInstallments } from "../src/domain.js";
import { pixCode, verifyMercadoPagoSignature, verifyStripeSignature } from "../src/payments.js";
import { seedDemo } from "../src/seed.js";

const fixedNow = () => new Date("2026-12-13T12:00:00Z");

function setup(extra: Record<string, unknown> = {}) {
  const db = new Db(":memory:");
  seedDemo(db, fixedNow());
  const sent: { to: string; subject: string; text: string }[] = [];
  const app = createApp({
    db,
    now: fixedNow,
    sendMail: async (to, subject, text) => {
      sent.push({ to, subject, text });
    },
    paymentEnv: {
      pixKey: "clinica@velmia.example.com",
      pixCity: "SAO PAULO",
      stripeKey: "",
      stripeWebhookSecret: "whsec_test",
      mercadoPagoToken: "",
      mercadoPagoWebhookSecret: "mp_secret",
      appUrl: "http://localhost:4173",
    },
    ...extra,
  });
  return { db, app, sent };
}
async function login(app: ReturnType<typeof createApp>) {
  const res = await app.request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "capturas@velmia.example.com",
      password: "velmia-exemplo-2026",
    }),
  });
  expect(res.status).toBe(200);
  return res.headers.get("set-cookie")!.split(";")[0];
}
const json = (cookie: string, body: unknown, method = "POST") => ({
  method,
  headers: { "Content-Type": "application/json", cookie },
  body: JSON.stringify(body),
});

describe("domínio", () => {
  it("parcela de 1 a 12 sem perder centavo", () => {
    expect(splitInstallments(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitInstallments(14900, 12).reduce((a, b) => a + b, 0)).toBe(14900);
    expect(() => splitInstallments(10000, 13)).toThrow();
    expect(() => splitInstallments(50, 1)).toThrow();
  });
  it("trava conflito de profissional e de sala, libera encaixe e cancelado", () => {
    const existing = [
      {
        startsAt: "2026-12-13T08:00",
        endsAt: "2026-12-13T08:40",
        professionalId: "pro1",
        roomId: "rom1",
        status: "confirmado",
        fitIn: 0,
      },
    ];
    const base = {
      startsAt: "2026-12-13T08:20",
      endsAt: "2026-12-13T09:00",
      status: "agendado",
      fitIn: 0,
    };
    expect(hasConflict({ ...base, professionalId: "pro1", roomId: "rom2" }, existing)).toBeTruthy();
    expect(hasConflict({ ...base, professionalId: "pro2", roomId: "rom1" }, existing)).toBeTruthy();
    expect(hasConflict({ ...base, professionalId: "pro2", roomId: "rom2" }, existing)).toBeUndefined();
    expect(
      hasConflict({ ...base, professionalId: "pro1", roomId: "rom1", fitIn: 1 }, existing),
    ).toBeUndefined();
    expect(
      hasConflict({ ...base, professionalId: "pro1", roomId: "rom1" }, [
        { ...existing[0], status: "cancelado" },
      ]),
    ).toBeUndefined();
    expect(
      hasConflict(
        { ...base, startsAt: "2026-12-13T08:40", professionalId: "pro1", roomId: "rom1" },
        existing,
      ),
    ).toBeUndefined();
  });
  it("saldo e situação da guia com glosa", () => {
    expect(billBalance(16000, 8000, 4000)).toBe(4000);
    expect(billStatus(16000, 8000, 4000, "2026-12-10", "2026-12-13")).toBe("glosa_parcial");
    expect(billStatus(9000, 9000, 0, "2026-12-10", "2026-12-13")).toBe("recebida");
    expect(billStatus(9000, 0, 9000, "2026-12-10", "2026-12-13")).toBe("glosada");
    expect(billStatus(9000, 0, 0, "2026-12-10", "2026-12-13")).toBe("vencida");
  });
  it("pix copia-e-cola tem CRC e valor", () => {
    const code = pixCode("clinica@velmia.example.com", "Clínica Exemplo", "São Paulo", 14900, "chg_1");
    expect(code).toContain("BR.GOV.BCB.PIX");
    expect(code).toContain("149.00");
    expect(code).toMatch(/6304[0-9A-F]{4}$/);
  });
  it("assinaturas de webhook", () => {
    const payload = JSON.stringify({ id: "evt_1" });
    const signature = createHmac("sha256", "whsec_test").update(`123.${payload}`).digest("hex");
    expect(verifyStripeSignature(payload, `t=123,v1=${signature}`, "whsec_test")).toBe(true);
    expect(verifyStripeSignature(payload, "t=123,v1=errada", "whsec_test")).toBe(false);
    const manifest = "id:999;request-id:req-1;ts:456;";
    const mp = createHmac("sha256", "mp_secret").update(manifest).digest("hex");
    expect(verifyMercadoPagoSignature("999", "req-1", `ts=456,v1=${mp}`, "mp_secret")).toBe(true);
    expect(verifyMercadoPagoSignature("999", "req-1", "ts=456,v1=errada", "mp_secret")).toBe(false);
  });
});

describe("fluxo da clínica", () => {
  it("agenda com trava, encaixe, prontuário, guia, glosa e recurso", async () => {
    const { app } = setup();
    const cookie = await login(app);
    const patients = (await (await app.request("/api/patients", { headers: { cookie } })).json()) as {
      patients: { id: string; photo: string }[];
    };
    expect(patients.patients[0].photo).toContain("data:image/");
    const professionals = (await (
      await app.request("/api/professionals", { headers: { cookie } })
    ).json()) as { professionals: { id: string; specialty: string }[] };
    const rooms = (await (await app.request("/api/rooms", { headers: { cookie } })).json()) as {
      rooms: { id: string }[];
    };
    const insurances = (await (await app.request("/api/insurances", { headers: { cookie } })).json()) as {
      insurances: { id: string }[];
      procedures: { id: string; name: string }[];
      prices: unknown[];
    };
    expect(insurances.prices.length).toBeGreaterThan(0);
    const agenda = (await (
      await app.request("/api/appointments?day=2026-12-13", { headers: { cookie } })
    ).json()) as {
      appointments: {
        id: string;
        professionalId: string;
        roomId: string;
        startsAt: string;
        fitIn: number;
      }[];
    };
    expect(agenda.appointments.some((a) => a.fitIn === 1)).toBe(true);
    const busy = agenda.appointments[0];
    const conflict = await app.request(
      "/api/appointments",
      json(cookie, {
        patientId: patients.patients[1].id,
        professionalId: busy.professionalId,
        roomId: rooms.rooms[1].id,
        procedureId: insurances.procedures[0].id,
        insuranceId: "",
        startsAt: busy.startsAt,
        endsAt: "2026-12-13T23:00",
        status: "agendado",
        fitIn: false,
        notes: "",
      }),
    );
    expect(conflict.status).toBe(409);
    const fitIn = await app.request(
      "/api/appointments",
      json(cookie, {
        patientId: patients.patients[1].id,
        professionalId: busy.professionalId,
        roomId: rooms.rooms[1].id,
        procedureId: insurances.procedures[0].id,
        insuranceId: insurances.insurances[0].id,
        startsAt: "2026-12-14T08:00",
        endsAt: "2026-12-14T08:40",
        status: "agendado",
        fitIn: true,
        notes: "Encaixe de teste",
      }),
    );
    expect(fitIn.status).toBe(201);
    const { id: appointmentId } = (await fitIn.json()) as { id: string };

    const record = await app.request(
      "/api/records",
      json(cookie, {
        patientId: patients.patients[1].id,
        appointmentId,
        professionalId: professionals.professionals[0].id,
        evolution: "Evolução de teste com anexo.",
        proceduresDone: "Consulta",
        attachmentName: "exame.pdf",
        attachmentData: "data:application/pdf;base64,JVBERi0xLjQK",
      }),
    );
    expect(record.status).toBe(201);
    const badAttachment = await app.request(
      "/api/records",
      json(cookie, {
        patientId: patients.patients[1].id,
        appointmentId: "",
        professionalId: "",
        evolution: "Anexo inválido aqui.",
        proceduresDone: "",
        attachmentName: "virus.exe",
        attachmentData: "data:application/octet-stream;base64,AAAA",
      }),
    );
    expect(badAttachment.status).toBe(400);

    const bill = await app.request("/api/bills/from-appointment", json(cookie, { appointmentId }));
    expect(bill.status).toBe(201);
    const duplicate = await app.request("/api/bills/from-appointment", json(cookie, { appointmentId }));
    expect(duplicate.status).toBe(409);
    const { id: billId } = (await bill.json()) as { id: string };
    const glosa = await app.request(
      `/api/bills/${billId}/glosa`,
      json(cookie, {
        reason: "Guia sem assinatura",
        amountCents: 2000,
      }),
    );
    expect(glosa.status).toBe(201);
    const { id: glosaId } = (await glosa.json()) as { id: string };
    const appeal = await app.request(
      `/api/glosas/${glosaId}/appeal`,
      json(cookie, {
        appeal: "Reenviei a guia assinada.",
      }),
    );
    expect(appeal.status).toBe(200);
    const resolve = await app.request(
      `/api/glosas/${glosaId}/resolve`,
      json(cookie, { outcome: "revertida" }),
    );
    expect(resolve.status).toBe(200);
    const bills = (await (await app.request("/api/bills", { headers: { cookie } })).json()) as {
      bills: { id: string; balanceCents: number; glossedCents: number }[];
    };
    const mine = bills.bills.find((b) => b.id === billId)!;
    expect(mine.glossedCents).toBe(0);
    expect(mine.balanceCents).toBeGreaterThan(0);
  });

  it("lembrete por e-mail, recuperação e erro claro sem SMTP", async () => {
    const { app, sent } = setup();
    const cookie = await login(app);
    const agenda = (await (
      await app.request("/api/appointments?day=2026-12-13", { headers: { cookie } })
    ).json()) as {
      appointments: { id: string }[];
    };
    const remind = await app.request(
      `/api/appointments/${agenda.appointments[0].id}/remind`,
      json(cookie, {}),
    );
    expect(remind.status).toBe(200);
    expect(sent[0].subject).toContain("Lembrete");
    const forgot = await app.request("/api/auth/forgot", json("", { email: "capturas@velmia.example.com" }));
    expect(forgot.status).toBe(200);
    expect(sent[1].text).toContain("reset=");

    const db = new Db(":memory:");
    seedDemo(db, fixedNow());
    const noSmtp = createApp({
      db,
      now: fixedNow,
      mailEnv: { host: "", port: 587, user: "", pass: "", from: "" },
    });
    const failed = await noSmtp.request(
      "/api/auth/forgot",
      json("", { email: "capturas@velmia.example.com" }),
    );
    expect(failed.status).toBe(503);
    expect(((await failed.json()) as { error: string }).error).toContain("SMTP_HOST");
  });

  it("foto inválida é recusada e limite do plano vale", async () => {
    const { app } = setup();
    const cookie = await login(app);
    const bad = await app.request(
      "/api/patients",
      json(cookie, {
        name: "Paciente Teste",
        document: "",
        birthDate: "",
        phone: "",
        email: "",
        insuranceId: "",
        insuranceCard: "",
        notes: "",
        photo: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      }),
    );
    expect(bad.status).toBe(400);
    const register = await app.request(
      "/api/auth/register",
      json("", {
        clinicName: "Clínica Nova",
        name: "Dona Nova",
        email: "nova@velmia.example.com",
        password: "senha-forte-1",
      }),
    );
    expect(register.status).toBe(201);
    const newCookie = register.headers.get("set-cookie")!.split(";")[0];
    for (let i = 0; i < 3; i++) {
      const created = await app.request(
        "/api/professionals",
        json(newCookie, {
          name: `Profissional ${i}`,
          specialty: "Clínica geral",
          council: "",
          email: "",
          phone: "",
          photo: "",
          active: true,
        }),
      );
      expect(created.status).toBe(201);
    }
    const fourth = await app.request(
      "/api/professionals",
      json(newCookie, {
        name: "Profissional Quatro",
        specialty: "Clínica geral",
        council: "",
        email: "",
        phone: "",
        photo: "",
        active: true,
      }),
    );
    expect(fourth.status).toBe(402);
  });

  it("cobrança parcial do plano via Pix e erro sem provedor", async () => {
    const { app } = setup();
    const cookie = await login(app);
    const checkout = await app.request(
      "/api/billing/checkout",
      json(cookie, {
        plan: "rede",
        provider: "pix",
        amountCents: 29950,
        installments: 2,
      }),
    );
    expect(checkout.status).toBe(201);
    const { charge } = (await checkout.json()) as {
      charge: { id: string; pixCode: string };
    };
    expect(charge.pixCode).toContain("BR.GOV.BCB.PIX");
    const confirm = await app.request(`/api/billing/charges/${charge.id}/confirm-pix`, json(cookie, {}));
    expect(confirm.status).toBe(200);
    const me = (await (await app.request("/api/me", { headers: { cookie } })).json()) as {
      plan: string;
    };
    expect(me.plan).toBe("rede");
    const noProvider = await app.request(
      "/api/billing/checkout",
      json(cookie, {
        plan: "clinica",
        provider: "stripe",
        amountCents: 10000,
        installments: 1,
      }),
    );
    expect(noProvider.status).toBe(503);
    expect(((await noProvider.json()) as { error: string }).error).toContain("STRIPE_SECRET_KEY");
  });

  it("webhook Stripe assinado paga uma vez só", async () => {
    const { app, db } = setup();
    const cookie = await login(app);
    const checkout = await app.request(
      "/api/billing/checkout",
      json(cookie, {
        plan: "clinica",
        provider: "pix",
        amountCents: 10000,
        installments: 1,
      }),
    );
    const { charge } = (await checkout.json()) as { charge: { id: string } };
    const payload = JSON.stringify({
      id: "evt_velmia_1",
      type: "checkout.session.completed",
      data: { object: { metadata: { charge_id: charge.id } } },
    });
    const signature = createHmac("sha256", "whsec_test").update(`123.${payload}`).digest("hex");
    const send = () =>
      app.request("/api/webhooks/stripe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "stripe-signature": `t=123,v1=${signature}`,
        },
        body: payload,
      });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    const row = db.get<{ status: string }>("SELECT status FROM charges WHERE id = ?", charge.id);
    expect(row?.status).toBe("paid");
    const forged = await app.request("/api/webhooks/stripe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": "t=123,v1=errada",
      },
      body: payload,
    });
    expect(forged.status).toBe(401);
  });

  it("relatório soma atendimentos, faltas e faturamento", async () => {
    const { app } = setup();
    const cookie = await login(app);
    const report = (await (
      await app.request("/api/report?from=2026-12-01&to=2026-12-31", {
        headers: { cookie },
      })
    ).json()) as {
      totals: { total: number; noShows: number };
      billedCents: number;
      byProfessional: unknown[];
    };
    expect(report.totals.total).toBeGreaterThan(0);
    expect(report.totals.noShows).toBe(1);
    expect(report.billedCents).toBeGreaterThan(0);
    expect(report.byProfessional.length).toBe(3);
  });
});
