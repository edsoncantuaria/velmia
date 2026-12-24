import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { insuranceOfPatient, matchesPatient } from "../web/src/options";
import type { Data, Patient } from "../web/src/types";

const fixedNow = () => new Date("2026-12-13T12:00:00Z");

/** Conta nova com um profissional, sala, convênio, procedimento e paciente. */
async function setup() {
  const app = createApp({ db: new Db(":memory:"), now: fixedNow, sendMail: async () => undefined });
  let cookie = "";
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    const res = await app.request(path, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    return {
      status: res.status,
      json: (text.startsWith("{") ? JSON.parse(text) : {}) as T,
      text,
    };
  };
  const create = async (path: string, body: unknown) =>
    (await call<{ id: string }>("POST", path, body)).json.id;
  await call("POST", "/api/auth/register", {
    clinicName: "Clínica Teste",
    name: "Pessoa Teste",
    email: "teste@example.com",
    password: "senha-forte-123",
  });
  const ids = {
    professional: await create("/api/professionals", { name: "Dra. Teste" }),
    room: await create("/api/rooms", { name: "Sala 1" }),
    insurance: await create("/api/insurances", { name: "Convênio Teste", paymentDays: 10 }),
    procedure: await create("/api/procedures", { name: "Consulta", basePriceCents: 30000 }),
    patient: "",
  };
  ids.patient = await create("/api/patients", { name: "Paciente Teste", insuranceId: ids.insurance });
  const visit = (start = "09:00", end = "09:30", extra = {}) => ({
    patientId: ids.patient,
    professionalId: ids.professional,
    roomId: ids.room,
    procedureId: ids.procedure,
    insuranceId: ids.insurance,
    startsAt: `2026-12-13T${start}`,
    endsAt: `2026-12-13T${end}`,
    ...extra,
  });
  return { app, call, create, ids, visit };
}

describe("exclusão e arquivo", () => {
  it("cadastro usado não é excluído, só arquivado; arquivado não entra em consulta nova", async () => {
    const { call, create, ids, visit } = await setup();
    const appointment = await create("/api/appointments", visit());
    for (const path of [
      `patients/${ids.patient}`,
      `rooms/${ids.room}`,
      `insurances/${ids.insurance}`,
      `procedures/${ids.procedure}`,
    ])
      expect((await call("DELETE", `/api/${path}`)).status).toBe(409);

    expect((await call("POST", `/api/patients/${ids.patient}/archive`, { archived: true })).status).toBe(200);
    expect((await call("POST", "/api/appointments", visit("14:00", "14:30"))).status).toBe(400);
    // A consulta que já existia continua editável.
    const update = await call("PUT", `/api/appointments/${appointment}`, visit("10:00", "10:30"));
    expect(update.status).toBe(200);
    await call("POST", `/api/patients/${ids.patient}/archive`, { archived: false });
    await call("POST", `/api/rooms/${ids.room}/archive`, { archived: true });
    expect((await call("POST", "/api/appointments", visit("15:00", "15:30"))).status).toBe(400);
  });

  it("sem uso, o cadastro sai junto com os preços", async () => {
    const { call, ids, create } = await setup();
    const insurance = await create("/api/insurances", { name: "Sem Uso" });
    await call("PUT", "/api/insurance-prices", {
      insuranceId: insurance,
      procedureId: ids.procedure,
      priceCents: 100,
    });
    expect((await call("DELETE", `/api/insurances/${insurance}`)).status).toBe(200);
    expect((await call<{ prices: unknown[] }>("GET", "/api/insurances")).json.prices).toEqual([]);
  });

  it("consulta sem guia é excluída; com guia fica, e guia cancelada pode ser gerada de novo", async () => {
    const { call, create, visit } = await setup();
    const loose = await create("/api/appointments", visit("08:00", "08:30"));
    expect((await call("DELETE", `/api/appointments/${loose}`)).status).toBe(200);
    const appointmentId = await create("/api/appointments", visit());
    const bill = await create("/api/bills/from-appointment", { appointmentId });
    expect((await call("DELETE", `/api/appointments/${appointmentId}`)).status).toBe(409);
    await call("POST", `/api/bills/${bill}/cancel`, {});
    expect((await call("POST", "/api/bills/from-appointment", { appointmentId })).status).toBe(201);
  });
});

describe("recebimentos", () => {
  it("guarda data e forma, estorna uma vez e o relatório segue a data do recebimento", async () => {
    const { call, create, visit } = await setup();
    const appointmentId = await create("/api/appointments", visit());
    const bill = await create("/api/bills/from-appointment", { appointmentId });
    const receive = (body: object) => call("POST", `/api/bills/${bill}/receive`, body);
    expect((await receive({ amountCents: 100, paidOn: "2026-12-14" })).status).toBe(400);
    expect((await receive({ amountCents: 10000, paidOn: "2026-11-30", method: "pix" })).status).toBe(200);
    expect((await receive({ amountCents: 5000 })).status).toBe(200);
    type Report = { receivedCents: number; billedCents: number; byInsurer: { billedCents: number }[] };
    const report = async (from: string, to: string) =>
      (await call<Report>("GET", `/api/report?from=${from}&to=${to}`)).json;
    expect((await report("2026-11-01", "2026-11-30")).receivedCents).toBe(10000);
    expect((await report("2026-12-01", "2026-12-31")).receivedCents).toBe(5000);

    type Receipt = { paidCents: number; payments: { id: string; method: string; reversedAt: string }[] };
    const receipt = async () => (await call<Receipt>("GET", `/api/bills/${bill}/receipt`)).json;
    const first = (await receipt()).payments[0];
    expect(first.method).toBe("pix");
    expect((await call("POST", `/api/bill-payments/${first.id}/reverse`, {})).status).toBe(200);
    expect((await call("POST", `/api/bill-payments/${first.id}/reverse`, {})).status).toBe(409);
    const after = await receipt();
    expect(after.paidCents).toBe(5000);
    expect(after.payments).toHaveLength(2);
    expect((await report("2026-11-01", "2026-11-30")).receivedCents).toBe(0);
  });

  it("glosa decidida não muda de novo", async () => {
    const { call, create, visit } = await setup();
    const appointmentId = await create("/api/appointments", visit());
    const bill = await create("/api/bills/from-appointment", { appointmentId });
    const glosa = await create(`/api/bills/${bill}/glosa`, { reason: "Sem guia", amountCents: 100 });
    expect((await call("POST", `/api/glosas/${glosa}/resolve`, { outcome: "mantida" })).status).toBe(200);
    expect((await call("POST", `/api/glosas/${glosa}/resolve`, { outcome: "revertida" })).status).toBe(409);
    expect((await call("POST", `/api/glosas/${glosa}/appeal`, { appeal: "texto" })).status).toBe(409);
  });
});

describe("ficha, conta e exportação", () => {
  it("histórico traz consultas, evoluções e guias só daquele paciente", async () => {
    const { call, create, ids, visit } = await setup();
    const appointmentId = await create("/api/appointments", visit());
    await create("/api/records", { patientId: ids.patient, appointmentId, evolution: "Sem queixas." });
    await create("/api/bills/from-appointment", { appointmentId });
    const other = await create("/api/patients", { name: "Outro Paciente" });
    type History = { appointments: unknown[]; records: unknown[]; bills: unknown[] };
    const mine = (await call<History>("GET", `/api/patients/${ids.patient}/history`)).json;
    expect([mine.appointments.length, mine.records.length, mine.bills.length]).toEqual([1, 1, 1]);
    const theirs = (await call<History>("GET", `/api/patients/${other}/history`)).json;
    expect(theirs).toEqual({ appointments: [], records: [], bills: [] });
    const csv = (await call("GET", "/api/export/appointments.csv")).text;
    expect(csv).toContain("Paciente Teste,Dra. Teste,Sala 1,Consulta,Convênio Teste");
  });

  it("edita a conta e troca a senha conferindo a atual", async () => {
    const { call } = await setup();
    await call("PUT", "/api/me", { name: "Novo Nome", clinicName: "Nova Clínica" });
    expect((await call("GET", "/api/me")).json).toMatchObject({
      name: "Novo Nome",
      clinicName: "Nova Clínica",
    });
    const change = (currentPassword: string) =>
      call("POST", "/api/me/password", { currentPassword, password: "outra-senha-456" });
    expect((await change("errada")).status).toBe(400);
    expect((await change("senha-forte-123")).status).toBe(200);
    expect((await call("GET", "/api/me")).status).toBe(200);
    const login = await call("POST", "/api/auth/login", {
      email: "teste@example.com",
      password: "outra-senha-456",
    });
    expect(login.status).toBe(200);
  });
});

describe("banco antigo", () => {
  it("ganha as colunas novas sem perder dados", () => {
    const dir = mkdtempSync(join(tmpdir(), "velmia-"));
    const path = join(dir, "antigo.db");
    const old = new DatabaseSync(path);
    old.exec(`
      CREATE TABLE rooms (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
      CREATE TABLE bill_payments (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, bill_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_on TEXT NOT NULL, created_at TEXT NOT NULL);
      INSERT INTO rooms VALUES ('r1','c1','Sala antiga','','2026-01-01');
      INSERT INTO bill_payments VALUES ('p1','c1','b1',500,'2026-01-02','2026-01-02');
    `);
    old.close();
    const db = new Db(path);
    expect(db.get("SELECT name, archived_at AS a FROM rooms")).toEqual({ name: "Sala antiga", a: "" });
    expect(db.get("SELECT amount_cents AS v, method, reversed_at AS r FROM bill_payments")).toEqual({
      v: 500,
      method: "",
      r: "",
    });
    new Db(path);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("preenchimento e busca na tela", () => {
  const patient = {
    id: "p",
    name: "Ana Costa",
    email: "",
    document: "123.456.789-09",
    phone: "21977770000",
    insuranceCard: "EX-1",
    insuranceId: "i",
  } as Patient;
  it("usa o convênio do paciente, salvo se estiver arquivado", () => {
    const data = (archivedAt: string) =>
      ({ patients: [patient], insurances: [{ id: "i", archivedAt }] }) as unknown as Data;
    expect(insuranceOfPatient(data(""), "p")).toBe("i");
    expect(insuranceOfPatient(data("2026-01-01"), "p")).toBe("");
  });
  it("acha por nome, CPF, telefone e carteirinha", () => {
    for (const query of ["ana", "456.789", "97777", "ex-1"])
      expect(matchesPatient(patient, query)).toBe(true);
    expect(matchesPatient(patient, "beto")).toBe(false);
  });
});
