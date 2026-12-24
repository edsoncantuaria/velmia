import type { Db } from "./db.js";
import { billBalance, billStatus } from "./domain.js";

export type BillRow = Record<string, unknown> & {
  id: string;
  createdAt: string;
  amountCents: number;
  paidCents: number;
  glossedCents: number;
  dueDate: string;
  canceledAt: string;
  guideNumber: string;
  paidAt: string;
  patientId: string;
  patientName: string;
  insuranceName: string;
};

/** Guias da clínica com saldo e situação calculados, na mesma forma em todas as telas. */
export function loadBillRows(db: Db, clinicId: string, today: string) {
  const rows = db.all<BillRow>(
    `SELECT b.id, b.appointment_id AS appointmentId, b.patient_id AS patientId,
     b.insurance_id AS insuranceId, b.guide_number AS guideNumber, b.amount_cents AS amountCents,
     b.paid_cents AS paidCents, b.canceled_at AS canceledAt, b.due_date AS dueDate, b.paid_at AS paidAt, b.created_at AS createdAt,
     p.name AS patientName, p.photo AS patientPhoto, COALESCE(i.name,'Particular') AS insuranceName,
     EXISTS(SELECT 1 FROM bill_payments bp WHERE bp.bill_id = b.id) AS hasPayments,
     COALESCE((SELECT SUM(g.amount_cents) FROM glosas g WHERE g.bill_id = b.id AND g.status != 'revertida'),0) AS glossedCents
     FROM bills b JOIN patients p ON p.id = b.patient_id
     LEFT JOIN insurances i ON i.id = b.insurance_id
     WHERE b.clinic_id = ? ORDER BY b.due_date DESC`,
    clinicId,
  );
  return rows.map((r) => ({
    ...r,
    balanceCents: billBalance(r.amountCents, r.paidCents, r.glossedCents, r.canceledAt),
    status: billStatus(r.amountCents, r.paidCents, r.glossedCents, r.dueDate, today, r.canceledAt),
  }));
}
