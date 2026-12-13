import type { Hono } from "hono";
import { z } from "zod";
import { money, str, type Context } from "./context.js";
import { PLANS, billBalance, billStatus, planOf } from "./domain.js";
import {
  CHARGE_COLS,
  createCharge,
  markChargePaid,
  recordWebhook,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from "./payments.js";
import { HttpError, id, nowIso, todaySP } from "./util.js";

export function registerFaturamento(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, paymentEnv, now, deps } = ctx;
  // ---------- Faturamento, guias e glosas ----------
  const billRows = (clinicId: string) => {
    const today = todaySP(now());
    const rows = db.all<
      Record<string, unknown> & {
        id: string;
        createdAt: string;
        amountCents: number;
        paidCents: number;
        glossedCents: number;
        dueDate: string;
      }
    >(
      `SELECT b.id, b.appointment_id AS appointmentId, b.patient_id AS patientId,
       b.insurance_id AS insuranceId, b.guide_number AS guideNumber, b.amount_cents AS amountCents,
       b.paid_cents AS paidCents, b.due_date AS dueDate, b.paid_at AS paidAt, b.created_at AS createdAt,
       p.name AS patientName, p.photo AS patientPhoto, COALESCE(i.name,'Particular') AS insuranceName,
       COALESCE((SELECT SUM(g.amount_cents) FROM glosas g WHERE g.bill_id = b.id AND g.status != 'revertida'),0) AS glossedCents
       FROM bills b JOIN patients p ON p.id = b.patient_id
       LEFT JOIN insurances i ON i.id = b.insurance_id
       WHERE b.clinic_id = ? ORDER BY b.due_date DESC`,
      clinicId,
    );
    return rows.map((r) => ({
      ...r,
      balanceCents: billBalance(r.amountCents, r.paidCents, r.glossedCents),
      status: billStatus(r.amountCents, r.paidCents, r.glossedCents, r.dueDate, today),
    }));
  };
  app.get("/api/bills", (c) => {
    const me = auth(c);
    return c.json({
      bills: billRows(me.clinicId),
      glosas: db.all(
        `SELECT g.id, g.bill_id AS billId, g.reason, g.amount_cents AS amountCents,
        g.status, g.appeal, g.created_at AS createdAt, g.resolved_at AS resolvedAt,
        b.guide_number AS guideNumber FROM glosas g JOIN bills b ON b.id = g.bill_id
        WHERE g.clinic_id = ? ORDER BY g.created_at DESC`,
        me.clinicId,
      ),
    });
  });
  app.post("/api/bills/from-appointment", async (c) => {
    const me = auth(c);
    const input = await body(c, z.object({ appointmentId: z.string().min(1) }));
    const apt = db.get<{
      patientId: string;
      insuranceId: string;
      procedureId: string;
      status: string;
      paymentDays: number;
      priceCents: number | null;
      basePriceCents: number | null;
    }>(
      `SELECT a.patient_id AS patientId, a.insurance_id AS insuranceId, a.procedure_id AS procedureId,
       a.status, COALESCE(i.payment_days, 0) AS paymentDays,
       (SELECT ip.price_cents FROM insurance_prices ip WHERE ip.insurance_id = a.insurance_id AND ip.procedure_id = a.procedure_id) AS priceCents,
       (SELECT pc.base_price_cents FROM procedures pc WHERE pc.id = a.procedure_id) AS basePriceCents
       FROM appointments a LEFT JOIN insurances i ON i.id = a.insurance_id
       WHERE a.id = ? AND a.clinic_id = ?`,
      input.appointmentId,
      me.clinicId,
    );
    if (!apt) throw new HttpError(404, "Não encontrei esse atendimento.");
    if (db.get("SELECT id FROM bills WHERE appointment_id = ?", input.appointmentId))
      throw new HttpError(409, "Esse atendimento já tem guia gerada.");
    const amount = apt.priceCents ?? apt.basePriceCents ?? 0;
    if (amount <= 0)
      throw new HttpError(
        400,
        "Sem valor para esse procedimento: cadastre o preço no convênio ou o valor particular.",
      );
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM bills WHERE clinic_id = ?",
      me.clinicId,
    )!.n;
    const due = new Date(now().getTime() + apt.paymentDays * 864e5);
    const billId = id("bil");
    db.run(
      `INSERT INTO bills (id, clinic_id, appointment_id, patient_id, insurance_id, guide_number,
      amount_cents, due_date, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      billId,
      me.clinicId,
      input.appointmentId,
      apt.patientId,
      apt.insuranceId,
      `GUIA-${String(count + 1).padStart(5, "0")}`,
      amount,
      todaySP(due),
      nowIso(),
    );
    return c.json({ id: billId }, 201);
  });
  app.post("/api/bills", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        patientId: z.string().min(1),
        insuranceId: str(60),
        amountCents: money.min(100),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
    own("patients", input.patientId, me.clinicId);
    if (input.insuranceId) own("insurances", input.insuranceId, me.clinicId);
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM bills WHERE clinic_id = ?",
      me.clinicId,
    )!.n;
    const billId = id("bil");
    db.run(
      `INSERT INTO bills (id, clinic_id, patient_id, insurance_id, guide_number, amount_cents, due_date, created_at)
      VALUES (?,?,?,?,?,?,?,?)`,
      billId,
      me.clinicId,
      input.patientId,
      input.insuranceId,
      `GUIA-${String(count + 1).padStart(5, "0")}`,
      input.amountCents,
      input.dueDate,
      nowIso(),
    );
    return c.json({ id: billId }, 201);
  });
  app.post("/api/bills/:id/receive", async (c) => {
    const me = auth(c);
    own("bills", param(c), me.clinicId);
    const input = await body(c, z.object({ amountCents: money.min(1) }));
    const bill = billRows(me.clinicId).find((b) => b.id === param(c))!;
    if (input.amountCents > bill.balanceCents)
      throw new HttpError(400, "Recebimento maior do que o saldo dessa guia não é aceito.");
    db.run(
      "UPDATE bills SET paid_cents = paid_cents + ?, paid_at = ? WHERE id = ?",
      input.amountCents,
      todaySP(now()),
      param(c),
    );
    return c.json({ ok: true });
  });
  app.post("/api/bills/:id/glosa", async (c) => {
    const me = auth(c);
    own("bills", param(c), me.clinicId);
    const input = await body(
      c,
      z.object({
        reason: z.string().trim().min(3).max(500),
        amountCents: money.min(1),
      }),
    );
    const bill = billRows(me.clinicId).find((b) => b.id === param(c))!;
    if (input.amountCents > bill.balanceCents)
      throw new HttpError(400, "A glosa não passa do saldo dessa guia.");
    const glosaId = id("glo");
    db.run(
      `INSERT INTO glosas (id, clinic_id, bill_id, reason, amount_cents, status, created_at)
      VALUES (?,?,?,?,?, 'aberta', ?)`,
      glosaId,
      me.clinicId,
      param(c),
      input.reason,
      input.amountCents,
      nowIso(),
    );
    return c.json({ id: glosaId }, 201);
  });
  app.post("/api/glosas/:id/appeal", async (c) => {
    const me = auth(c);
    own("glosas", param(c), me.clinicId);
    const input = await body(c, z.object({ appeal: z.string().trim().min(3).max(4000) }));
    db.run(
      "UPDATE glosas SET appeal = ?, status = 'em_recurso' WHERE id = ? AND status = 'aberta'",
      input.appeal,
      param(c),
    );
    return c.json({ ok: true });
  });
  app.post("/api/glosas/:id/resolve", async (c) => {
    const me = auth(c);
    own("glosas", param(c), me.clinicId);
    const input = await body(c, z.object({ outcome: z.enum(["revertida", "mantida"]) }));
    db.run("UPDATE glosas SET status = ?, resolved_at = ? WHERE id = ?", input.outcome, nowIso(), param(c));
    return c.json({ ok: true });
  });

  // ---------- Relatório ----------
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
    const bills = billRows(me.clinicId).filter(
      (b) => String(b.createdAt).slice(0, 10) >= from && String(b.createdAt).slice(0, 10) <= to,
    );
    return c.json({
      from,
      to,
      byProfessional,
      totals,
      billedCents: bills.reduce((s, b) => s + b.amountCents, 0),
      receivedCents: bills.reduce((s, b) => s + b.paidCents, 0),
      glossedCents: bills.reduce((s, b) => s + b.glossedCents, 0),
      openCents: bills.reduce((s, b) => s + b.balanceCents, 0),
    });
  });

  // ---------- Plano e cobrança ----------
  app.get("/api/billing", (c) => {
    const me = auth(c);
    return c.json({
      plan: me.plan,
      plans: PLANS,
      usage: {
        professionals: db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM professionals WHERE clinic_id = ? AND active = 1",
          me.clinicId,
        )!.n,
        patients: db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM patients WHERE clinic_id = ?",
          me.clinicId,
        )!.n,
      },
      charges: db.all(
        `SELECT ${CHARGE_COLS} FROM charges WHERE clinic_id = ? ORDER BY created_at DESC LIMIT 30`,
        me.clinicId,
      ),
      providers: {
        pix: Boolean(paymentEnv.pixKey),
        stripe: Boolean(paymentEnv.stripeKey),
        mercadopago: Boolean(paymentEnv.mercadoPagoToken),
      },
    });
  });
  app.post("/api/billing/checkout", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        plan: z.enum(["essencial", "clinica", "rede"]),
        provider: z.string().min(1),
        amountCents: money.min(100),
        installments: z.number().int().min(1).max(12),
      }),
    );
    const plan = planOf(input.plan);
    const charge = await createCharge(
      db,
      {
        clinicId: me.clinicId,
        clinicName: me.clinicName,
        purpose: "plan",
        refId: plan.key,
        title: `Zevra ${plan.name} — ${me.clinicName}`,
        provider: input.provider,
        amountCents: input.amountCents,
        installments: input.installments,
        maxCents: plan.priceCents,
      },
      paymentEnv,
      deps.fetchFn,
    );
    return c.json({ charge }, 201);
  });
  app.post("/api/billing/charges/:id/confirm-pix", (c) => {
    const me = auth(c);
    const row = db.get<{ provider: string }>(
      "SELECT provider FROM charges WHERE id = ? AND clinic_id = ?",
      param(c),
      me.clinicId,
    );
    if (!row) throw new HttpError(404, "Não encontrei essa cobrança.");
    if (row.provider !== "pix") throw new HttpError(400, "Só confirmo manualmente cobrança Pix.");
    markChargePaid(db, param(c));
    return c.json({ ok: true });
  });

  app.post("/api/webhooks/stripe", async (c) => {
    const payload = await c.req.text();
    if (
      !verifyStripeSignature(payload, c.req.header("stripe-signature") ?? "", paymentEnv.stripeWebhookSecret)
    )
      throw new HttpError(401, "Assinatura inválida.");
    const event = JSON.parse(payload) as {
      id: string;
      type: string;
      data?: { object?: { metadata?: { charge_id?: string } } };
    };
    if (!recordWebhook(db, "stripe", event.id)) return c.json({ ok: true, duplicate: true });
    const chargeId = event.data?.object?.metadata?.charge_id;
    if (event.type === "checkout.session.completed" && chargeId) markChargePaid(db, chargeId);
    return c.json({ ok: true });
  });
  app.post("/api/webhooks/mercadopago", async (c) => {
    const payload = (await c.req.json().catch(() => ({}))) as {
      id?: number | string;
      type?: string;
      data?: { id?: string };
    };
    const dataId = String(payload.data?.id ?? c.req.query("data.id") ?? "");
    if (
      !verifyMercadoPagoSignature(
        dataId,
        c.req.header("x-request-id") ?? "",
        c.req.header("x-signature") ?? "",
        paymentEnv.mercadoPagoWebhookSecret,
      )
    )
      throw new HttpError(401, "Assinatura inválida.");
    if (!recordWebhook(db, "mercadopago", String(payload.id ?? dataId)))
      return c.json({ ok: true, duplicate: true });
    if (payload.type === "payment" && dataId && paymentEnv.mercadoPagoToken) {
      const fetchFn = deps.fetchFn ?? fetch;
      const res = await fetchFn(`https://api.mercadopago.com/v1/payments/${dataId}`, {
        headers: { Authorization: `Bearer ${paymentEnv.mercadoPagoToken}` },
      });
      if (res.ok) {
        const payment = (await res.json()) as {
          status?: string;
          external_reference?: string;
        };
        if (payment.status === "approved" && payment.external_reference)
          markChargePaid(db, payment.external_reference);
      }
    }
    return c.json({ ok: true });
  });
}
