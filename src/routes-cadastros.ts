import type { Hono } from "hono";
import { z } from "zod";
import { loadBillRows } from "./bill-rows.js";
import { str, type Context, type SessionUser } from "./context.js";
import { planOf } from "./domain.js";
import { APPOINTMENT_COLS, APPOINTMENT_FROM } from "./routes-agenda.js";
import { HttpError, id, nowIso, todaySP, validatePhoto } from "./util.js";

export function registerCadastros(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, now } = ctx;
  // ---------- Cadastros ----------
  app.get("/api/patients", (c) => {
    const me = auth(c);
    return c.json({
      patients: db.all(
        `SELECT p.id, p.name, p.document, p.birth_date AS birthDate, p.phone, p.email,
       p.insurance_id AS insuranceId, p.insurance_card AS insuranceCard, p.notes, p.photo,
       p.archived_at AS archivedAt,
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

  app.get("/api/patients/:id/history", (c) => {
    const me = auth(c);
    own("patients", param(c), me.clinicId);
    return c.json({
      appointments: db.all(
        `SELECT ${APPOINTMENT_COLS} ${APPOINTMENT_FROM}
         WHERE a.clinic_id = ? AND a.patient_id = ? ORDER BY a.starts_at DESC`,
        me.clinicId,
        param(c),
      ),
      records: db.all(
        `SELECT rec.id, rec.appointment_id AS appointmentId, rec.evolution,
         rec.procedures_done AS proceduresDone, rec.attachment_name AS attachmentName,
         rec.created_at AS createdAt, COALESCE(pr.name,'') AS professionalName
         FROM records rec LEFT JOIN professionals pr ON pr.id = rec.professional_id
         WHERE rec.clinic_id = ? AND rec.patient_id = ? ORDER BY rec.created_at DESC`,
        me.clinicId,
        param(c),
      ),
      bills: loadBillRows(db, me.clinicId, todaySP(now())).filter((b) => b.patientId === param(c)),
    });
  });
  app.post("/api/patients/:id/archive", async (c) => {
    const me = auth(c);
    own("patients", param(c), me.clinicId);
    const input = await body(c, z.object({ archived: z.boolean() }));
    db.run("UPDATE patients SET archived_at = ? WHERE id = ?", input.archived ? nowIso() : "", param(c));
    return c.json({ ok: true });
  });
  /** Só cadastro sem história some de vez; quem já passou pela clínica é arquivado. */
  app.delete("/api/patients/:id", (c) => {
    const me = auth(c);
    own("patients", param(c), me.clinicId);
    const used = ["appointments", "records", "bills"].some((table) =>
      db.get(`SELECT id FROM ${table} WHERE patient_id = ?`, param(c)),
    );
    if (used)
      throw new HttpError(
        409,
        "Paciente com consultas, prontuário ou guias não pode ser excluído. Arquive o cadastro.",
      );
    db.run("DELETE FROM patients WHERE id = ?", param(c));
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
}
