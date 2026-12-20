import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { shouldSeedDemo } from "../src/env.js";

const fixedNow = () => new Date("2026-12-13T12:00:00Z");
const DAY = "2026-12-14";

function setup() {
  const db = new Db(":memory:");
  const app = createApp({
    db,
    now: fixedNow,
    sendMail: async () => undefined,
    paymentEnv: {
      pixKey: "clinica@velmia.example.com",
      pixCity: "SAO PAULO",
      stripeKey: "",
      stripeWebhookSecret: "whsec_test",
      mercadoPagoToken: "",
      mercadoPagoWebhookSecret: "mp_secret",
      appUrl: "http://localhost:4173",
    },
  });
  return { db, app };
}
type App = ReturnType<typeof setup>["app"];

/** Cliente mínimo de uma conta: cookie próprio, JSON de ida e volta. */
function client(app: App, cookie = "") {
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    const res = await app.request(path, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: unknown = text;
    try {
      json = JSON.parse(text);
    } catch {
      /* CSV e texto puro ficam como string */
    }
    return { status: res.status, json: json as T, headers: res.headers };
  };
  return { call, cookie };
}
async function register(app: App, name: string, email: string) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clinicName: name, name: "Dona da Clínica", email, password: "senha-forte-123" }),
  });
  expect(res.status).toBe(201);
  return client(app, res.headers.get("set-cookie")!.split(";")[0]);
}
type Created = { id: string };

async function build(c: ReturnType<typeof client>) {
  const prof = (
    await c.call<Created>("POST", "/api/professionals", {
      name: "Dr. Criado no Fluxo",
      specialty: "Cardiologia",
      council: "CRM 1",
    })
  ).json.id;
  const room1 = (await c.call<Created>("POST", "/api/rooms", { name: "Sala A", kind: "Consultório" })).json
    .id;
  const room2 = (await c.call<Created>("POST", "/api/rooms", { name: "Sala B", kind: "Consultório" })).json
    .id;
  const insurance = (
    await c.call<Created>("POST", "/api/insurances", {
      name: "Convênio Criado",
      ansCode: "9",
      paymentDays: 10,
    })
  ).json.id;
  const procedure = (
    await c.call<Created>("POST", "/api/procedures", {
      code: "1",
      name: "Consulta criada",
      basePriceCents: 30000,
    })
  ).json.id;
  await c.call("PUT", "/api/insurance-prices", {
    insuranceId: insurance,
    procedureId: procedure,
    priceCents: 20000,
  });
  const patient = (
    await c.call<Created>("POST", "/api/patients", {
      name: "Paciente Criada",
      email: "criada@example.com",
      insuranceId: insurance,
      insuranceCard: "123",
    })
  ).json.id;
  const other = (await c.call<Created>("POST", "/api/patients", { name: "Segundo Paciente" })).json.id;
  return { prof, room1, room2, insurance, procedure, patient, other };
}
const slot = (ids: Awaited<ReturnType<typeof build>>, start: string, end: string, extra = {}) => ({
  patientId: ids.patient,
  professionalId: ids.prof,
  roomId: ids.room1,
  procedureId: ids.procedure,
  insuranceId: ids.insurance,
  startsAt: `${DAY}T${start}`,
  endsAt: `${DAY}T${end}`,
  status: "agendado",
  fitIn: false,
  notes: "",
  ...extra,
});

describe("fluxo entre telas com dados criados", () => {
  it("paciente, profissional e sala novos percorrem agenda, convênio, prontuário e faturamento", async () => {
    const { app } = setup();
    const c = await register(app, "Clínica Nova", "nova@example.com");

    const empty = await c.call<{ appointments: unknown[] }>("GET", `/api/appointments?day=${DAY}`);
    expect(empty.json.appointments).toEqual([]);
    expect((await c.call<{ patients: unknown[] }>("GET", "/api/patients")).json.patients).toEqual([]);

    const ids = await build(c);
    const patients = (
      await c.call<{ patients: { id: string; insuranceName: string }[] }>("GET", "/api/patients")
    ).json.patients;
    expect(patients.find((p) => p.id === ids.patient)?.insuranceName).toBe("Convênio Criado");

    // Agenda: marca, trava conflito de profissional e de sala, aceita encaixe.
    const created = await c.call<Created>("POST", "/api/appointments", slot(ids, "09:00", "09:40"));
    expect(created.status).toBe(201);
    const aptId = created.json.id;
    const sameProf = await c.call("POST", "/api/appointments", {
      ...slot(ids, "09:20", "10:00", { patientId: ids.other }),
      roomId: ids.room2,
    });
    expect(sameProf.status).toBe(409);
    const prof2 = (await c.call<Created>("POST", "/api/professionals", { name: "Dra. Segunda" })).json.id;
    const sameRoom = await c.call("POST", "/api/appointments", {
      ...slot(ids, "09:20", "10:00", { patientId: ids.other }),
      professionalId: prof2,
    });
    expect(sameRoom.status).toBe(409);
    const day = (
      await c.call<{ appointments: { id: string; patientName: string; roomName: string }[] }>(
        "GET",
        `/api/appointments?day=${DAY}`,
      )
    ).json.appointments;
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ id: aptId, patientName: "Paciente Criada", roomName: "Sala A" });

    const fitIn = await c.call<Created>("POST", "/api/appointments", {
      ...slot(ids, "09:20", "10:00", { patientId: ids.other, fitIn: true }),
      roomId: ids.room2,
      insuranceId: "",
    });
    expect(fitIn.status).toBe(201);

    // Confirmar e concluir mesmo com o encaixe sobreposto: só o status muda.
    const confirm = await c.call(
      "PUT",
      `/api/appointments/${aptId}`,
      slot(ids, "09:00", "09:40", { status: "confirmado" }),
    );
    expect(confirm.status).toBe(200);
    const attended = await c.call(
      "PUT",
      `/api/appointments/${aptId}`,
      slot(ids, "09:00", "09:40", { status: "atendido" }),
    );
    expect(attended.status).toBe(200);

    // Prontuário: paciente criado + consulta dele; consulta de outro paciente é recusada.
    const record = await c.call<Created>("POST", "/api/records", {
      patientId: ids.patient,
      appointmentId: aptId,
      professionalId: ids.prof,
      evolution: "Evolução do paciente criado no fluxo.",
    });
    expect(record.status).toBe(201);
    const wrongLink = await c.call("POST", "/api/records", {
      patientId: ids.other,
      appointmentId: aptId,
      evolution: "Consulta de outro paciente.",
    });
    expect(wrongLink.status).toBe(400);
    const records = (
      await c.call<{ records: { patientName: string }[] }>("GET", `/api/records?patientId=${ids.patient}`)
    ).json.records;
    expect(records).toEqual([expect.objectContaining({ patientName: "Paciente Criada" })]);

    // Faturamento: guia nasce com o preço do convênio criado (200,00 e não 300,00).
    const bill = await c.call<Created>("POST", "/api/bills/from-appointment", { appointmentId: aptId });
    expect(bill.status).toBe(201);
    const billsRes = (
      await c.call<{
        bills: { id: string; amountCents: number; insuranceName: string; patientName: string }[];
      }>("GET", "/api/bills")
    ).json.bills;
    expect(billsRes[0]).toMatchObject({
      amountCents: 20000,
      insuranceName: "Convênio Criado",
      patientName: "Paciente Criada",
    });
    const glosa = await c.call<Created>("POST", `/api/bills/${bill.json.id}/glosa`, {
      reason: "Guia sem assinatura",
      amountCents: 5000,
    });
    expect(glosa.status).toBe(201);
    const afterGlosa = (
      await c.call<{ bills: { balanceCents: number; status: string }[] }>("GET", "/api/bills")
    ).json.bills[0];
    expect(afterGlosa).toMatchObject({ balanceCents: 15000, status: "glosa_parcial" });
  });

  it("agenda: cancelar libera o horário, remarcar respeita conflito, inativo e guia de cancelada são recusados", async () => {
    const { app } = setup();
    const c = await register(app, "Clínica Agenda", "agenda@example.com");
    const ids = await build(c);
    const first = (await c.call<Created>("POST", "/api/appointments", slot(ids, "08:00", "08:40"))).json.id;
    const fit = await c.call("POST", "/api/appointments", {
      ...slot(ids, "08:20", "09:00", { patientId: ids.other, fitIn: true }),
      roomId: ids.room2,
    });
    expect(fit.status).toBe(201);

    // Cancelar a consulta original com encaixe em cima não pode dar conflito.
    const cancel = await c.call(
      "PUT",
      `/api/appointments/${first}`,
      slot(ids, "08:00", "08:40", { status: "cancelado" }),
    );
    expect(cancel.status).toBe(200);
    // O horário cancelado volta a ficar livre para outro paciente sem encaixe.
    const reuse = await c.call<Created>(
      "POST",
      "/api/appointments",
      slot(ids, "08:00", "08:20", { patientId: ids.other }),
    );
    expect(reuse.status).toBe(201);

    // Guia de consulta cancelada não existe.
    const billCancelled = await c.call("POST", "/api/bills/from-appointment", { appointmentId: first });
    expect(billCancelled.status).toBe(400);

    // Remarcar para horário ocupado trava; para horário livre passa.
    const clash = await c.call(
      "PUT",
      `/api/appointments/${reuse.json.id}`,
      slot(ids, "08:30", "08:50", { patientId: ids.other }),
    );
    expect(clash.status).toBe(409);
    const moved = await c.call(
      "PUT",
      `/api/appointments/${reuse.json.id}`,
      slot(ids, "11:00", "11:30", { patientId: ids.other }),
    );
    expect(moved.status).toBe(200);
    const list = (
      await c.call<{ appointments: { id: string; startsAt: string }[] }>(
        "GET",
        `/api/appointments?day=${DAY}`,
      )
    ).json.appointments;
    expect(list.find((a) => a.id === reuse.json.id)?.startsAt).toBe(`${DAY}T11:00`);

    // Profissional inativo não recebe consulta nova.
    await c.call("PUT", `/api/professionals/${ids.prof}`, { name: "Dr. Criado no Fluxo", active: false });
    const inactive = await c.call("POST", "/api/appointments", slot(ids, "15:00", "15:30"));
    expect(inactive.status).toBe(400);
  });

  it("cobrança parcial, recibo, cancelamento e cobrança do plano", async () => {
    const { app } = setup();
    const c = await register(app, "Clínica Caixa", "caixa@example.com");
    const ids = await build(c);
    const apt = (
      await c.call<Created>("POST", "/api/appointments", slot(ids, "10:00", "10:30", { status: "atendido" }))
    ).json.id;
    const bill = (await c.call<Created>("POST", "/api/bills/from-appointment", { appointmentId: apt })).json
      .id;

    expect((await c.call("POST", `/api/bills/${bill}/receive`, { amountCents: 8000 })).status).toBe(200);
    expect((await c.call("POST", `/api/bills/${bill}/receive`, { amountCents: 99999 })).status).toBe(400);
    expect((await c.call("POST", `/api/bills/${bill}/receive`, { amountCents: 4000 })).status).toBe(200);
    const receipt = await c.call<{
      guideNumber: string;
      patientName: string;
      clinicName: string;
      amountCents: number;
      paidCents: number;
      balanceCents: number;
      payments: { number: string; amountCents: number }[];
    }>("GET", `/api/bills/${bill}/receipt`);
    expect(receipt.status).toBe(200);
    expect(receipt.json).toMatchObject({
      guideNumber: "GUIA-00001",
      patientName: "Paciente Criada",
      clinicName: "Clínica Caixa",
      amountCents: 20000,
      paidCents: 12000,
      balanceCents: 8000,
    });
    expect(receipt.json.payments.map((p) => p.amountCents)).toEqual([8000, 4000]);
    expect(new Set(receipt.json.payments.map((p) => p.number)).size).toBe(2);

    // Guia com recebimento não é cancelada; guia sem movimento é.
    expect((await c.call("POST", `/api/bills/${bill}/cancel`, {})).status).toBe(409);
    const manual = (
      await c.call<Created>("POST", "/api/bills", {
        patientId: ids.patient,
        amountCents: 5000,
        dueDate: "2026-12-20",
      })
    ).json.id;
    expect((await c.call("POST", `/api/bills/${manual}/cancel`, {})).status).toBe(200);
    const bills = (
      await c.call<{ bills: { id: string; status: string; balanceCents: number }[] }>("GET", "/api/bills")
    ).json.bills;
    expect(bills.find((b) => b.id === manual)).toMatchObject({ status: "cancelada", balanceCents: 0 });
    expect((await c.call("POST", `/api/bills/${manual}/receive`, { amountCents: 100 })).status).toBe(400);
    const report = (
      await c.call<{ billedCents: number; openCents: number }>(
        "GET",
        `/api/report?from=2026-12-01&to=2026-12-31`,
      )
    ).json;
    expect(report.billedCents).toBe(20000);
    expect(report.openCents).toBe(8000);

    // Cobrança do plano: parcial via Pix, cancelável enquanto pendente.
    const charge = await c.call<{ charge: { id: string; status: string } }>("POST", "/api/billing/checkout", {
      plan: "clinica",
      provider: "pix",
      amountCents: 10000,
      installments: 2,
    });
    expect(charge.status).toBe(201);
    const chargeId = charge.json.charge.id;
    expect((await c.call("POST", `/api/billing/charges/${chargeId}/cancel`, {})).status).toBe(200);
    const billing = (
      await c.call<{ charges: { id: string; status: string }[]; plan: string }>("GET", "/api/billing")
    ).json;
    expect(billing.charges.find((x) => x.id === chargeId)?.status).toBe("canceled");
    expect((await c.call("POST", `/api/billing/charges/${chargeId}/confirm-pix`, {})).status).toBe(409);
    expect((await c.call("POST", `/api/billing/charges/${chargeId}/cancel`, {})).status).toBe(409);
    expect(billing.plan).toBe("essencial");
  });

  it("relogar persiste os dados e as contas ficam isoladas", async () => {
    const { app } = setup();
    const a = await register(app, "Clínica A", "a@example.com");
    const ids = await build(a);
    const apt = (
      await a.call<Created>("POST", "/api/appointments", slot(ids, "09:00", "09:30", { status: "atendido" }))
    ).json.id;
    const bill = (await a.call<Created>("POST", "/api/bills/from-appointment", { appointmentId: apt })).json
      .id;
    const rec = (
      await a.call<Created>("POST", "/api/records", {
        patientId: ids.patient,
        evolution: "Com anexo para isolamento.",
        attachmentName: "exame.pdf",
        attachmentData: "data:application/pdf;base64,JVBERi0xLjQK",
      })
    ).json.id;

    await a.call("POST", "/api/auth/logout", {});
    expect((await a.call("GET", "/api/patients")).status).toBe(401);
    const login = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@example.com", password: "senha-forte-123" }),
    });
    expect(login.status).toBe(200);
    const again = client(app, login.headers.get("set-cookie")!.split(";")[0]);
    expect((await again.call<{ patients: unknown[] }>("GET", "/api/patients")).json.patients).toHaveLength(2);
    expect((await again.call<{ bills: unknown[] }>("GET", "/api/bills")).json.bills).toHaveLength(1);

    const b = await register(app, "Clínica B", "b@example.com");
    for (const path of ["/api/patients", "/api/professionals", "/api/rooms", "/api/records", "/api/bills"]) {
      const body = (await b.call<Record<string, unknown[]>>("GET", path)).json;
      expect(Object.values(body).flat()).toEqual([]);
    }
    expect((await b.call("GET", `/api/appointments?day=${DAY}`)).json).toMatchObject({ appointments: [] });
    expect((await b.call("PUT", `/api/patients/${ids.patient}`, { name: "Invasor" })).status).toBe(404);
    expect((await b.call("PUT", `/api/appointments/${apt}`, slot(ids, "09:00", "09:30"))).status).toBe(404);
    expect((await b.call("POST", "/api/appointments", slot(ids, "13:00", "13:30"))).status).toBe(404);
    expect((await b.call("POST", `/api/bills/${bill}/receive`, { amountCents: 100 })).status).toBe(404);
    expect((await b.call("POST", `/api/bills/${bill}/cancel`, {})).status).toBe(404);
    expect((await b.call("GET", `/api/bills/${bill}/receipt`)).status).toBe(404);
    expect((await b.call("GET", `/api/records/${rec}/attachment`)).status).toBe(404);

    const exported = await again.call<{
      clinic: { name: string };
      patients: unknown[];
      bills: unknown[];
      users?: unknown;
    }>("GET", "/api/export");
    expect(exported.status).toBe(200);
    expect(exported.json.clinic.name).toBe("Clínica A");
    expect(exported.json.patients).toHaveLength(2);
    expect(exported.json.bills).toHaveLength(1);
    expect(JSON.stringify(exported.json)).not.toMatch(/password|scrypt|velmia_session/i);
    const exportedB = (await b.call<{ patients: unknown[] }>("GET", "/api/export")).json;
    expect(exportedB.patients).toEqual([]);
    const csv = await again.call<string>("GET", "/api/export/patients.csv");
    expect(csv.status).toBe(200);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(csv.json).toContain("Paciente Criada");
    expect(csv.json).not.toContain("Clínica B");
    expect((await again.call("GET", "/api/export/usuarios.csv")).status).toBe(404);
    expect((await app.request("/api/export")).status).toBe(401);
  });

  it("demo nunca liga por padrão nem em produção", () => {
    expect(shouldSeedDemo({})).toBe(false);
    expect(shouldSeedDemo({ SEED_DEMO: "1" })).toBe(true);
    expect(shouldSeedDemo({ SEED_DEMO: "1", NODE_ENV: "production" })).toBe(false);
    expect(shouldSeedDemo({ SEED_DEMO: "1", NODE_ENV: "production", ALLOW_DEMO_IN_PRODUCTION: "1" })).toBe(
      true,
    );
  });
});
