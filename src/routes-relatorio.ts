import type { Hono } from "hono";
import { loadBillRows, type BillRow } from "./bill-rows.js";
import type { Context } from "./context.js";
import { todaySP } from "./util.js";

export function registerRelatorio(app: Hono, ctx: Context) {
  const { db, auth, now } = ctx;
  /** Dinheiro que entrou no período, pela data do recebimento (não pela data da guia). */
  const receivedBetween = (clinicId: string, bills: BillRow[], from: string, to: string) => {
    const payments = db.all<{ billId: string; amountCents: number; paidOn: string }>(
      `SELECT bill_id AS billId, amount_cents AS amountCents, paid_on AS paidOn
       FROM bill_payments WHERE clinic_id = ? AND reversed_at = ''`,
      clinicId,
    );
    const inRange = (day: string) => day >= from && day <= to;
    const recorded = new Map<string, number>();
    for (const p of payments) recorded.set(p.billId, (recorded.get(p.billId) ?? 0) + p.amountCents);
    // Valor recebido antes do histórico por parcela conta na data do último recebimento da guia.
    const previous = bills
      .filter((b) => inRange(String(b.paidAt || b.createdAt).slice(0, 10)))
      .reduce((sum, b) => sum + Math.max(0, b.paidCents - (recorded.get(b.id) ?? 0)), 0);
    return payments.filter((p) => inRange(p.paidOn)).reduce((sum, p) => sum + p.amountCents, previous);
  };
  app.get("/api/report", (c) => {
    const me = auth(c);
    const from = c.req.query("from") ?? todaySP(now()).slice(0, 8) + "01";
    const to = c.req.query("to") ?? todaySP(now());
    const byProfessional = db.all(
      `SELECT pr.name AS professionalName, pr.photo AS professionalPhoto, pr.specialty,
       COUNT(a.id) AS total,
       SUM(CASE WHEN a.status='atendido' THEN 1 ELSE 0 END) AS attended,
       SUM(CASE WHEN a.status='faltou' THEN 1 ELSE 0 END) AS noShows,
       SUM(CASE WHEN a.status='cancelado' THEN 1 ELSE 0 END) AS cancelled
       FROM appointments a JOIN professionals pr ON pr.id = a.professional_id
       WHERE a.clinic_id = ? AND substr(a.starts_at,1,10) BETWEEN ? AND ?
       GROUP BY pr.id ORDER BY total DESC`,
      me.clinicId,
      from,
      to,
    );
    const totals = db.get<{ total: number; attended: number; noShows: number }>(
      `SELECT COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN status='atendido' THEN 1 ELSE 0 END),0) AS attended,
       COALESCE(SUM(CASE WHEN status='faltou' THEN 1 ELSE 0 END),0) AS noShows
       FROM appointments WHERE clinic_id = ? AND substr(starts_at,1,10) BETWEEN ? AND ?`,
      me.clinicId,
      from,
      to,
    );
    const all = loadBillRows(db, me.clinicId, todaySP(now()));
    const bills = all.filter(
      (b) =>
        !b.canceledAt && String(b.createdAt).slice(0, 10) >= from && String(b.createdAt).slice(0, 10) <= to,
    );
    const byInsurer = new Map<
      string,
      { insuranceName: string; bills: number; billedCents: number; glossedCents: number; openCents: number }
    >();
    for (const bill of bills) {
      const row = byInsurer.get(bill.insuranceName) ?? {
        insuranceName: bill.insuranceName,
        bills: 0,
        billedCents: 0,
        glossedCents: 0,
        openCents: 0,
      };
      row.bills += 1;
      row.billedCents += bill.amountCents;
      row.glossedCents += bill.glossedCents;
      row.openCents += bill.balanceCents;
      byInsurer.set(bill.insuranceName, row);
    }
    return c.json({
      from,
      to,
      byProfessional,
      totals,
      billedCents: bills.reduce((s, b) => s + b.amountCents, 0),
      receivedCents: receivedBetween(me.clinicId, all, from, to),
      byInsurer: [...byInsurer.values()].sort((a, b) => b.billedCents - a.billedCents),
      glossedCents: bills.reduce((s, b) => s + b.glossedCents, 0),
      openCents: bills.reduce((s, b) => s + b.balanceCents, 0),
    });
  });
}
