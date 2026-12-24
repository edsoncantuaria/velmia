import type { Hono } from "hono";
import { z } from "zod";
import { str, type Context, type SessionUser } from "./context.js";
import { APPOINTMENT_STATUSES, hasConflict, type Slot } from "./domain.js";
import { HttpError, id, nowIso, todaySP, validateAttachment } from "./util.js";

export const APPOINTMENT_COLS = `a.id, a.patient_id AS patientId, a.professional_id AS professionalId,
  a.room_id AS roomId, a.procedure_id AS procedureId, a.insurance_id AS insuranceId,
  a.starts_at AS startsAt, a.ends_at AS endsAt, a.status, a.fit_in AS fitIn, a.notes,
  a.reminder_sent_at AS reminderSentAt, p.name AS patientName, p.photo AS patientPhoto,
  p.email AS patientEmail, pr.name AS professionalName, pr.photo AS professionalPhoto,
  pr.specialty, r.name AS roomName, COALESCE(pc.name,'') AS procedureName,
  COALESCE(i.name,'Particular') AS insuranceName`;
export const APPOINTMENT_FROM = `FROM appointments a JOIN patients p ON p.id = a.patient_id
  JOIN professionals pr ON pr.id = a.professional_id JOIN rooms r ON r.id = a.room_id
  LEFT JOIN procedures pc ON pc.id = a.procedure_id
  LEFT JOIN insurances i ON i.id = a.insurance_id`;
export function registerAgenda(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, sendMail, now } = ctx;
  // ---------- Agenda ----------
  app.get("/api/appointments", (c) => {
    const me = auth(c);
    const day = c.req.query("day") ?? todaySP(now());
    return c.json({
      day,
      appointments: db.all(
        `SELECT ${APPOINTMENT_COLS} ${APPOINTMENT_FROM}
       WHERE a.clinic_id = ? AND substr(a.starts_at,1,10) = ? ORDER BY a.starts_at`,
        me.clinicId,
        day,
      ),
    });
  });
  const appointmentSchema = z.object({
    patientId: z.string().min(1),
    professionalId: z.string().min(1),
    roomId: z.string().min(1),
    procedureId: str(60),
    insuranceId: str(60),
    startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    endsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    status: z.enum(APPOINTMENT_STATUSES).default("agendado"),
    fitIn: z.boolean().default(false),
    notes: str(1000),
  });
  const checkSlot = (me: SessionUser, input: z.infer<typeof appointmentSchema>, excludeId = "") => {
    if (input.endsAt <= input.startsAt)
      throw new HttpError(400, "O horário de fim precisa ser depois do início.");
    own("patients", input.patientId, me.clinicId);
    own("professionals", input.professionalId, me.clinicId);
    own("rooms", input.roomId, me.clinicId);
    if (input.procedureId) own("procedures", input.procedureId, me.clinicId);
    if (input.insuranceId) own("insurances", input.insuranceId, me.clinicId);
    const previous = excludeId
      ? db.get<{ professionalId: string; roomId: string; startsAt: string; endsAt: string }>(
          `SELECT professional_id AS professionalId, room_id AS roomId, starts_at AS startsAt,
           ends_at AS endsAt FROM appointments WHERE id = ?`,
          excludeId,
        )
      : undefined;
    const sameSlot =
      previous !== undefined &&
      previous.professionalId === input.professionalId &&
      previous.roomId === input.roomId &&
      previous.startsAt === input.startsAt &&
      previous.endsAt === input.endsAt;
    // Cadastro arquivado não entra em consulta nova; a consulta antiga que já o usa segue editável.
    const current = excludeId
      ? db.get<{ patientId: string; roomId: string }>(
          "SELECT patient_id AS patientId, room_id AS roomId FROM appointments WHERE id = ?",
          excludeId,
        )
      : undefined;
    const archived = (table: string, rowId: string) =>
      db.get<{ archivedAt: string }>(`SELECT archived_at AS archivedAt FROM ${table} WHERE id = ?`, rowId)
        ?.archivedAt;
    if (current?.patientId !== input.patientId && archived("patients", input.patientId))
      throw new HttpError(400, "Esse paciente está arquivado. Reative o cadastro para agendar.");
    if (current?.roomId !== input.roomId && archived("rooms", input.roomId))
      throw new HttpError(400, "Essa sala está arquivada. Reative ou escolha outra.");
    // Só horário novo precisa de profissional ativo: consulta antiga de quem saiu segue editável.
    if (!sameSlot) {
      const active = db.get<{ active: number }>(
        "SELECT active FROM professionals WHERE id = ?",
        input.professionalId,
      );
      if (!active?.active)
        throw new HttpError(400, "Esse profissional está inativo e não recebe consultas novas.");
    }
    // Cancelar ou só mudar o status de um horário que já existia nunca conflita (ex.: original com encaixe em cima).
    if (input.status === "cancelado" || sameSlot) return;
    const existing = db.all<Slot & { id: string }>(
      `SELECT id, starts_at AS startsAt, ends_at AS endsAt, professional_id AS professionalId,
       room_id AS roomId, status, fit_in AS fitIn FROM appointments
       WHERE clinic_id = ? AND substr(starts_at,1,10) = ? AND id != ?`,
      me.clinicId,
      input.startsAt.slice(0, 10),
      excludeId,
    );
    const conflict = hasConflict({ ...input, fitIn: input.fitIn ? 1 : 0 }, existing);
    if (conflict)
      throw new HttpError(
        409,
        "Esse horário já está ocupado para esse profissional ou sala. Escolha outro horário ou marque como encaixe.",
      );
  };
  app.post("/api/appointments", async (c) => {
    const me = auth(c);
    const input = await body(c, appointmentSchema);
    checkSlot(me, input);
    const appointmentId = id("apt");
    db.run(
      `INSERT INTO appointments (id, clinic_id, patient_id, professional_id, room_id, procedure_id,
      insurance_id, starts_at, ends_at, status, fit_in, notes, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      appointmentId,
      me.clinicId,
      input.patientId,
      input.professionalId,
      input.roomId,
      input.procedureId,
      input.insuranceId,
      input.startsAt,
      input.endsAt,
      input.status,
      input.fitIn ? 1 : 0,
      input.notes,
      nowIso(),
    );
    return c.json({ id: appointmentId }, 201);
  });
  app.put("/api/appointments/:id", async (c) => {
    const me = auth(c);
    own("appointments", param(c), me.clinicId);
    const input = await body(c, appointmentSchema);
    checkSlot(me, input, param(c));
    db.run(
      `UPDATE appointments SET patient_id=?, professional_id=?, room_id=?, procedure_id=?,
      insurance_id=?, starts_at=?, ends_at=?, status=?, fit_in=?, notes=? WHERE id=?`,
      input.patientId,
      input.professionalId,
      input.roomId,
      input.procedureId,
      input.insuranceId,
      input.startsAt,
      input.endsAt,
      input.status,
      input.fitIn ? 1 : 0,
      input.notes,
      param(c),
    );
    return c.json({ ok: true });
  });
  /** Lançamento errado pode ser apagado; com guia ou prontuário o caminho é cancelar. */
  app.delete("/api/appointments/:id", (c) => {
    const me = auth(c);
    own("appointments", param(c), me.clinicId);
    if (db.get("SELECT id FROM bills WHERE appointment_id = ?", param(c)))
      throw new HttpError(409, "Consulta com guia não pode ser excluída. Mude o status para cancelado.");
    if (db.get("SELECT id FROM records WHERE appointment_id = ?", param(c)))
      throw new HttpError(
        409,
        "Consulta com prontuário não pode ser excluída. Mude o status para cancelado.",
      );
    db.run("DELETE FROM appointments WHERE id = ?", param(c));
    return c.json({ ok: true });
  });
  app.post("/api/appointments/:id/remind", async (c) => {
    const me = auth(c);
    const row = db.get<{
      patientName: string;
      patientEmail: string;
      professionalName: string;
      startsAt: string;
      roomName: string;
    }>(
      `SELECT p.name AS patientName, p.email AS patientEmail, pr.name AS professionalName,
       a.starts_at AS startsAt, r.name AS roomName ${APPOINTMENT_FROM}
       WHERE a.id = ? AND a.clinic_id = ?`,
      param(c),
      me.clinicId,
    );
    if (!row) throw new HttpError(404, "Consulta não encontrada.");
    if (!row.patientEmail) throw new HttpError(400, "Paciente sem e-mail cadastrado para lembrete.");
    const [day, time] = row.startsAt.split("T");
    await sendMail(
      row.patientEmail,
      `Lembrete da sua consulta na ${me.clinicName}`,
      `Olá, ${row.patientName}.\n\nSua consulta com ${row.professionalName} é em ${day.split("-").reverse().join("/")} às ${time}, em ${row.roomName}.\nSe precisar remarcar, responda este e-mail.`,
    );
    db.run("UPDATE appointments SET reminder_sent_at = ? WHERE id = ?", nowIso(), param(c));
    return c.json({ ok: true });
  });

  // ---------- Prontuário ----------
  app.get("/api/records", (c) => {
    const me = auth(c);
    const patientId = c.req.query("patientId") ?? "";
    const rows = db.all<Record<string, unknown>>(
      `SELECT rec.id, rec.patient_id AS patientId, rec.appointment_id AS appointmentId,
       rec.professional_id AS professionalId, rec.evolution, rec.procedures_done AS proceduresDone,
       rec.attachment_name AS attachmentName, rec.created_at AS createdAt,
       p.name AS patientName, p.photo AS patientPhoto, COALESCE(pr.name,'') AS professionalName
       FROM records rec JOIN patients p ON p.id = rec.patient_id
       LEFT JOIN professionals pr ON pr.id = rec.professional_id
       WHERE rec.clinic_id = ? AND (? = '' OR rec.patient_id = ?)
       ORDER BY rec.created_at DESC`,
      me.clinicId,
      patientId,
      patientId,
    );
    return c.json({ records: rows });
  });
  app.post("/api/records", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        patientId: z.string().min(1),
        appointmentId: str(60),
        professionalId: str(60),
        evolution: z.string().trim().min(3).max(8000),
        proceduresDone: str(4000),
        attachmentName: str(200),
        attachmentData: z.string().max(2_900_000).default(""),
      }),
    );
    own("patients", input.patientId, me.clinicId);
    if (input.appointmentId) {
      own("appointments", input.appointmentId, me.clinicId);
      const linked = db.get<{ patientId: string }>(
        "SELECT patient_id AS patientId FROM appointments WHERE id = ?",
        input.appointmentId,
      );
      if (linked?.patientId !== input.patientId)
        throw new HttpError(
          400,
          "Essa consulta é de outro paciente. Escolha a consulta do paciente do prontuário.",
        );
    }
    if (input.professionalId) own("professionals", input.professionalId, me.clinicId);
    validateAttachment(input.attachmentData, input.attachmentName);
    const recordId = id("rec");
    db.run(
      `INSERT INTO records (id, clinic_id, patient_id, appointment_id, professional_id,
      evolution, procedures_done, attachment_name, attachment_data, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
      recordId,
      me.clinicId,
      input.patientId,
      input.appointmentId,
      input.professionalId,
      input.evolution,
      input.proceduresDone,
      input.attachmentName,
      input.attachmentData,
      nowIso(),
    );
    return c.json({ id: recordId }, 201);
  });
  app.get("/api/records/:id/attachment", (c) => {
    const me = auth(c);
    const row = db.get<{ name: string; data: string }>(
      "SELECT attachment_name AS name, attachment_data AS data FROM records WHERE id = ? AND clinic_id = ?",
      param(c),
      me.clinicId,
    );
    if (!row || !row.data) throw new HttpError(404, "Esse registro não tem anexo.");
    return c.json({ name: row.name, data: row.data });
  });
}
