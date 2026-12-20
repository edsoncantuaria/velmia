import type { Hono } from "hono";
import { z } from "zod";
import { money, str, type Context, type SessionUser } from "./context.js";
import { planOf } from "./domain.js";
import { HttpError, id, nowIso, validatePhoto } from "./util.js";

export function registerCadastros(app: Hono, ctx: Context) {
  const { db, auth, body, param, own } = ctx;
  // ---------- Cadastros ----------
  app.get("/api/patients", (c) => {
    const me = auth(c);
    return c.json({
      patients: db.all(
        `SELECT p.id, p.name, p.document, p.birth_date AS birthDate, p.phone, p.email,
       p.insurance_id AS insuranceId, p.insurance_card AS insuranceCard, p.notes, p.photo,
       COALESCE(i.name,'Particular') AS insuranceName
       FROM patients p LEFT JOIN insurances i ON i.id = p.insurance_id
       WHERE p.clinic_id = ? ORDER BY p.name`,
        me.clinicId,
      ),
    });
  });
  const patientSchema = z.object({
    name: z.string().trim().min(2).max(160),
    document: str(40),
    birthDate: str(10),
    phone: str(40),
    email: str(160),
    insuranceId: str(60),
    insuranceCard: str(60),
    notes: str(2000),
    photo: z.string().max(1_500_000).default(""),
  });
  app.post("/api/patients", async (c) => {
    const me = auth(c);
    const input = await body(c, patientSchema);
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM patients WHERE clinic_id = ?",
      me.clinicId,
    )!.n;
    if (count >= planOf(me.plan).maxPatients)
      throw new HttpError(
        402,
        `O plano ${planOf(me.plan).name} guarda até ${planOf(me.plan).maxPatients} pacientes. Suba de plano para cadastrar mais.`,
      );
    if (input.insuranceId) own("insurances", input.insuranceId, me.clinicId);
    const patientId = id("pat");
    db.run(
      `INSERT INTO patients (id, clinic_id, name, document, birth_date, phone, email, insurance_id, insurance_card, notes, photo, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      patientId,
      me.clinicId,
      input.name,
      input.document,
      input.birthDate,
      input.phone,
      input.email,
      input.insuranceId,
      input.insuranceCard,
      input.notes,
      validatePhoto(input.photo),
      nowIso(),
    );
    return c.json({ id: patientId }, 201);
  });
  app.put("/api/patients/:id", async (c) => {
    const me = auth(c);
    own("patients", param(c), me.clinicId);
    const input = await body(c, patientSchema);
    if (input.insuranceId) own("insurances", input.insuranceId, me.clinicId);
    db.run(
      `UPDATE patients SET name=?, document=?, birth_date=?, phone=?, email=?, insurance_id=?, insurance_card=?, notes=?, photo=? WHERE id=?`,
      input.name,
      input.document,
      input.birthDate,
      input.phone,
      input.email,
      input.insuranceId,
      input.insuranceCard,
      input.notes,
      validatePhoto(input.photo),
      param(c),
    );
    return c.json({ ok: true });
  });

  app.get("/api/professionals", (c) => {
    const me = auth(c);
    return c.json({
      professionals: db.all(
        `SELECT id, name, specialty, council, email, phone, photo, active FROM professionals
       WHERE clinic_id = ? ORDER BY name`,
        me.clinicId,
      ),
    });
  });
  const professionalSchema = z.object({
    name: z.string().trim().min(2).max(160),
    specialty: str(120),
    council: str(60),
    email: str(160),
    phone: str(40),
    photo: z.string().max(1_500_000).default(""),
    active: z.boolean().default(true),
  });
  /** Profissional ativo conta no limite do plano, ao cadastrar e ao reativar. */
  const assertProfessionalSlot = (me: SessionUser) => {
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM professionals WHERE clinic_id = ? AND active = 1",
      me.clinicId,
    )!.n;
    if (count >= planOf(me.plan).maxProfessionals)
      throw new HttpError(
        402,
        `O plano ${planOf(me.plan).name} tem até ${planOf(me.plan).maxProfessionals} profissionais ativos. Suba de plano para cadastrar mais.`,
      );
  };
  app.post("/api/professionals", async (c) => {
    const me = auth(c);
    const input = await body(c, professionalSchema);
    if (input.active) assertProfessionalSlot(me);
    const profId = id("pro");
    db.run(
      `INSERT INTO professionals (id, clinic_id, name, specialty, council, email, phone, photo, active, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
      profId,
      me.clinicId,
      input.name,
      input.specialty,
      input.council,
      input.email,
      input.phone,
      validatePhoto(input.photo),
      input.active ? 1 : 0,
      nowIso(),
    );
    return c.json({ id: profId }, 201);
  });
  app.put("/api/professionals/:id", async (c) => {
    const me = auth(c);
    own("professionals", param(c), me.clinicId);
    const input = await body(c, professionalSchema);
    const wasActive = db.get<{ active: number }>(
      "SELECT active FROM professionals WHERE id = ?",
      param(c),
    )!.active;
    if (input.active && !wasActive) assertProfessionalSlot(me);
    db.run(
      `UPDATE professionals SET name=?, specialty=?, council=?, email=?, phone=?, photo=?, active=? WHERE id=?`,
      input.name,
      input.specialty,
      input.council,
      input.email,
      input.phone,
      validatePhoto(input.photo),
      input.active ? 1 : 0,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.get("/api/rooms", (c) => {
    const me = auth(c);
    return c.json({
      rooms: db.all("SELECT id, name, kind FROM rooms WHERE clinic_id = ? ORDER BY name", me.clinicId),
    });
  });
  app.post("/api/rooms", async (c) => {
    const me = auth(c);
    const input = await body(c, z.object({ name: z.string().trim().min(1).max(120), kind: str(80) }));
    const roomId = id("rom");
    db.run(
      "INSERT INTO rooms (id, clinic_id, name, kind, created_at) VALUES (?,?,?,?,?)",
      roomId,
      me.clinicId,
      input.name,
      input.kind,
      nowIso(),
    );
    return c.json({ id: roomId }, 201);
  });

  app.get("/api/insurances", (c) => {
    const me = auth(c);
    return c.json({
      insurances: db.all(
        `SELECT id, name, ans_code AS ansCode, payment_days AS paymentDays
        FROM insurances WHERE clinic_id = ? ORDER BY name`,
        me.clinicId,
      ),
      procedures: db.all(
        `SELECT id, code, name, base_price_cents AS basePriceCents
        FROM procedures WHERE clinic_id = ? ORDER BY name`,
        me.clinicId,
      ),
      prices: db.all(
        `SELECT id, insurance_id AS insuranceId, procedure_id AS procedureId, price_cents AS priceCents
        FROM insurance_prices WHERE clinic_id = ?`,
        me.clinicId,
      ),
    });
  });
  app.post("/api/insurances", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        name: z.string().trim().min(2).max(160),
        ansCode: str(30),
        paymentDays: z.number().int().min(0).max(365).default(30),
      }),
    );
    const insuranceId = id("ins");
    db.run(
      "INSERT INTO insurances (id, clinic_id, name, ans_code, payment_days, created_at) VALUES (?,?,?,?,?,?)",
      insuranceId,
      me.clinicId,
      input.name,
      input.ansCode,
      input.paymentDays,
      nowIso(),
    );
    return c.json({ id: insuranceId }, 201);
  });
  app.post("/api/procedures", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        code: str(30),
        name: z.string().trim().min(2).max(200),
        basePriceCents: money.default(0),
      }),
    );
    const procedureId = id("prc");
    db.run(
      "INSERT INTO procedures (id, clinic_id, code, name, base_price_cents, created_at) VALUES (?,?,?,?,?,?)",
      procedureId,
      me.clinicId,
      input.code,
      input.name,
      input.basePriceCents,
      nowIso(),
    );
    return c.json({ id: procedureId }, 201);
  });
  app.put("/api/insurance-prices", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        insuranceId: z.string().min(1),
        procedureId: z.string().min(1),
        priceCents: money,
      }),
    );
    own("insurances", input.insuranceId, me.clinicId);
    own("procedures", input.procedureId, me.clinicId);
    db.run(
      `INSERT INTO insurance_prices (id, clinic_id, insurance_id, procedure_id, price_cents)
      VALUES (?,?,?,?,?) ON CONFLICT(insurance_id, procedure_id) DO UPDATE SET price_cents = excluded.price_cents`,
      id("ipr"),
      me.clinicId,
      input.insuranceId,
      input.procedureId,
      input.priceCents,
    );
    return c.json({ ok: true });
  });
}
