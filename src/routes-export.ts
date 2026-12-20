import type { Hono } from "hono";
import type { Context } from "./context.js";
import { HttpError, nowIso } from "./util.js";

type Row = Record<string, unknown>;

/** Consultas de cada tabela da clínica, com os mesmos nomes de campo da API. */
const TABLES: Record<string, string> = {
  patients: `SELECT id, name, document, birth_date AS birthDate, phone, email, insurance_id AS insuranceId,
    insurance_card AS insuranceCard, notes, photo, created_at AS createdAt FROM patients WHERE clinic_id = ? ORDER BY name`,
  professionals: `SELECT id, name, specialty, council, email, phone, photo, active, created_at AS createdAt
    FROM professionals WHERE clinic_id = ? ORDER BY name`,
  rooms: "SELECT id, name, kind, created_at AS createdAt FROM rooms WHERE clinic_id = ? ORDER BY name",
  insurances: `SELECT id, name, ans_code AS ansCode, payment_days AS paymentDays, created_at AS createdAt
    FROM insurances WHERE clinic_id = ? ORDER BY name`,
  procedures: `SELECT id, code, name, base_price_cents AS basePriceCents, created_at AS createdAt
    FROM procedures WHERE clinic_id = ? ORDER BY name`,
  prices: `SELECT id, insurance_id AS insuranceId, procedure_id AS procedureId, price_cents AS priceCents
    FROM insurance_prices WHERE clinic_id = ?`,
  appointments: `SELECT id, patient_id AS patientId, professional_id AS professionalId, room_id AS roomId,
    procedure_id AS procedureId, insurance_id AS insuranceId, starts_at AS startsAt, ends_at AS endsAt,
    status, fit_in AS fitIn, notes, created_at AS createdAt FROM appointments WHERE clinic_id = ? ORDER BY starts_at`,
  records: `SELECT id, patient_id AS patientId, appointment_id AS appointmentId, professional_id AS professionalId,
    evolution, procedures_done AS proceduresDone, attachment_name AS attachmentName,
    attachment_data AS attachmentData, created_at AS createdAt FROM records WHERE clinic_id = ? ORDER BY created_at`,
  bills: `SELECT id, appointment_id AS appointmentId, patient_id AS patientId, insurance_id AS insuranceId,
    guide_number AS guideNumber, amount_cents AS amountCents, paid_cents AS paidCents, due_date AS dueDate,
    paid_at AS paidAt, canceled_at AS canceledAt, created_at AS createdAt FROM bills WHERE clinic_id = ? ORDER BY created_at`,
  billPayments: `SELECT id, bill_id AS billId, amount_cents AS amountCents, paid_on AS paidOn, created_at AS createdAt
    FROM bill_payments WHERE clinic_id = ? ORDER BY created_at`,
  glosas: `SELECT id, bill_id AS billId, reason, amount_cents AS amountCents, status, appeal,
    created_at AS createdAt, resolved_at AS resolvedAt FROM glosas WHERE clinic_id = ? ORDER BY created_at`,
  charges: `SELECT id, purpose, ref_id AS refId, provider, status, amount_cents AS amountCents, installments,
    created_at AS createdAt, paid_at AS paidAt FROM charges WHERE clinic_id = ? ORDER BY created_at`,
};
/** Planilhas: só o que a pessoa abre no Excel; foto e anexo ficam no JSON completo. */
const CSV_TABLES: Record<string, string[]> = {
  patients: ["name", "document", "birthDate", "phone", "email", "insuranceCard", "notes", "createdAt"],
  appointments: ["startsAt", "endsAt", "status", "fitIn", "notes", "patientId", "professionalId", "roomId"],
  bills: [
    "guideNumber",
    "amountCents",
    "paidCents",
    "dueDate",
    "paidAt",
    "canceledAt",
    "patientId",
    "createdAt",
  ],
};

/** Aspas e quebra de linha escapadas; células que começam com fórmula ganham apóstrofo. */
export const csvCell = (value: unknown): string => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export const toCsv = (columns: string[], rows: Row[]): string =>
  "\uFEFF" +
  [columns.join(","), ...rows.map((r) => columns.map((k) => csvCell(r[k])).join(","))].join("\r\n") +
  "\r\n";

export function registerExport(app: Hono, ctx: Context) {
  const { db, auth } = ctx;
  const load = (table: string, clinicId: string) => db.all<Row>(TABLES[table], clinicId);

  app.get("/api/export", (c) => {
    const me = auth(c);
    const data: Record<string, unknown> = {
      exportedAt: nowIso(),
      app: "velmia",
      clinic: { name: me.clinicName, plan: me.plan },
    };
    for (const table of Object.keys(TABLES)) data[table] = load(table, me.clinicId);
    c.header("Content-Disposition", 'attachment; filename="velmia-dados.json"');
    return c.json(data);
  });
  app.get("/api/export/:file", (c) => {
    const me = auth(c);
    const file = c.req.param("file");
    const table = file.replace(/\.csv$/, "");
    const columns = CSV_TABLES[table];
    if (!columns || !file.endsWith(".csv")) throw new HttpError(404, "Exportação não encontrada.");
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header("Content-Disposition", `attachment; filename="velmia-${table}.csv"`);
    return c.body(toCsv(columns, load(table, me.clinicId)));
  });
}
