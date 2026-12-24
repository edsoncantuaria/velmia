import type { Hono } from "hono";
import { z } from "zod";
import { money, str, type Context } from "./context.js";
import { loadBillRows } from "./bill-rows.js";
import { PLANS, PAYMENT_METHODS, planOf } from "./domain.js";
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
  const billRows = (clinicId: string) => loadBillRows(db, clinicId, todaySP(now()));
  const glosaStatus = (glosaId: string) =>
    db.get<{ status: string }>("SELECT status FROM glosas WHERE id = ?", glosaId)!.status;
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
    if (!apt) throw new HttpError(404, "Atendimento não encontrado.");
    if (apt.status === "cancelado" || apt.status === "faltou")
      throw new HttpError(400, "Consulta cancelada ou com falta não gera guia.");
    if (db.get("SELECT id FROM bills WHERE appointment_id = ? AND canceled_at = ''", input.appointmentId))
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
    const input = await body(
      c,
      z.object({
        amountCents: money.min(1),
        paidOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        method: z.enum(PAYMENT_METHODS).default(""),
      }),
    );
    const bill = billRows(me.clinicId).find((b) => b.id === param(c))!;
    if (bill.canceledAt) throw new HttpError(400, "Guia cancelada não recebe pagamento.");
    if (input.amountCents > bill.balanceCents)
      throw new HttpError(400, "Recebimento maior do que o saldo dessa guia não é aceito.");
    const today = todaySP(now());
    const paidOn = input.paidOn ?? today;
    if (paidOn > today) throw new HttpError(400, "A data do recebimento não pode ser no futuro.");
    db.tx(() => {
      db.run(
        "UPDATE bills SET paid_cents = paid_cents + ?, paid_at = MAX(paid_at, ?) WHERE id = ?",
        input.amountCents,
        paidOn,
        param(c),
      );
      db.run(
        `INSERT INTO bill_payments (id, clinic_id, bill_id, amount_cents, paid_on, method, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        id("pay"),
        me.clinicId,
        param(c),
        input.amountCents,
        paidOn,
        input.method,
        nowIso(),
      );
    });
    return c.json({ ok: true });
  });
  /** Estorno: o lançamento continua no histórico, marcado, e o valor volta ao saldo. */
  app.post("/api/bill-payments/:id/reverse", (c) => {
    const me = auth(c);
    const payment = db.get<{ billId: string; amountCents: number; reversedAt: string }>(
      `SELECT bill_id AS billId, amount_cents AS amountCents, reversed_at AS reversedAt
       FROM bill_payments WHERE id = ? AND clinic_id = ?`,
      param(c),
      me.clinicId,
    );
    if (!payment) throw new HttpError(404, "Recebimento não encontrado.");
    if (payment.reversedAt) throw new HttpError(409, "Esse recebimento já foi estornado.");
    db.tx(() => {
      db.run("UPDATE bill_payments SET reversed_at = ? WHERE id = ?", nowIso(), param(c));
      db.run(
        `UPDATE bills SET paid_cents = paid_cents - ?,
         paid_at = CASE WHEN paid_cents - ? <= 0 THEN '' ELSE COALESCE(
           (SELECT MAX(paid_on) FROM bill_payments WHERE bill_id = bills.id AND reversed_at = ''), paid_at) END
         WHERE id = ?`,
        payment.amountCents,
        payment.amountCents,
        payment.billId,
      );
    });
    return c.json({ ok: true });
  });
  app.get("/api/bills/:id/receipt", (c) => {
    const me = auth(c);
    own("bills", param(c), me.clinicId);
    const bill = billRows(me.clinicId).find((b) => b.id === param(c))!;
    const payments = db.all<{
      id: string;
      amountCents: number;
      paidOn: string;
      method: string;
      reversedAt: string;
    }>(
      `SELECT id, amount_cents AS amountCents, paid_on AS paidOn, method, reversed_at AS reversedAt
       FROM bill_payments WHERE bill_id = ? ORDER BY created_at, rowid`,
      param(c),
    );
    // Guias com valor recebido antes do histórico por parcela entram como uma linha de saldo anterior.
    const recorded = payments.reduce((sum, p) => sum + (p.reversedAt ? 0 : p.amountCents), 0);
    const lines = payments.map((p, i) => ({ ...p, number: `${bill.guideNumber}-R${i + 1}` }));
    if (bill.paidCents > recorded)
      lines.unshift({
        id: "previous",
        amountCents: bill.paidCents - recorded,
        paidOn: String(bill.paidAt || bill.createdAt).slice(0, 10),
        method: "",
        reversedAt: "",
        number: `${bill.guideNumber}-R0`,
      });
    return c.json({
      clinicName: me.clinicName,
      guideNumber: bill.guideNumber,
      patientName: bill.patientName,
      insuranceName: bill.insuranceName,
      amountCents: bill.amountCents,
      paidCents: bill.paidCents,
      glossedCents: bill.glossedCents,
      balanceCents: bill.balanceCents,
      status: bill.status,
      payments: lines,
    });
  });
  app.post("/api/bills/:id/cancel", (c) => {
    const me = auth(c);
    own("bills", param(c), me.clinicId);
    const bill = billRows(me.clinicId).find((b) => b.id === param(c))!;
    if (bill.canceledAt) throw new HttpError(409, "Essa guia já está cancelada.");
    if (bill.paidCents > 0)
      throw new HttpError(
        409,
        "Guia com recebimento não pode ser cancelada. Registre a glosa ou ajuste o saldo.",
      );
    const live = db.get("SELECT id FROM glosas WHERE bill_id = ? AND status != 'revertida'", param(c));
    if (live)
      throw new HttpError(409, "Guia com glosa em andamento não pode ser cancelada. Resolva a glosa antes.");
    db.run("UPDATE bills SET canceled_at = ? WHERE id = ?", nowIso(), param(c));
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
    if (bill.canceledAt) throw new HttpError(400, "Guia cancelada não recebe glosa.");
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
    if (glosaStatus(param(c)) !== "aberta") throw new HttpError(409, "Só glosa aberta aceita recurso.");
    db.run("UPDATE glosas SET appeal = ?, status = 'em_recurso' WHERE id = ?", input.appeal, param(c));
    return c.json({ ok: true });
  });
  app.post("/api/glosas/:id/resolve", async (c) => {
    const me = auth(c);
    own("glosas", param(c), me.clinicId);
    const input = await body(c, z.object({ outcome: z.enum(["revertida", "mantida"]) }));
    if (!["aberta", "em_recurso"].includes(glosaStatus(param(c))))
      throw new HttpError(409, "Essa glosa já tem decisão registrada.");
    db.run("UPDATE glosas SET status = ?, resolved_at = ? WHERE id = ?", input.outcome, nowIso(), param(c));
    return c.json({ ok: true });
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
        title: `Velmia ${plan.name} — ${me.clinicName}`,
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
    const row = db.get<{ provider: string; status: string }>(
      "SELECT provider, status FROM charges WHERE id = ? AND clinic_id = ?",
      param(c),
      me.clinicId,
    );
    if (!row) throw new HttpError(404, "Cobrança não encontrada.");
    if (row.provider !== "pix") throw new HttpError(400, "Confirmação manual só para cobrança Pix.");
    if (row.status !== "pending") throw new HttpError(409, "Essa cobrança já foi paga ou cancelada.");
    markChargePaid(db, param(c));
    return c.json({ ok: true });
  });
  app.post("/api/billing/charges/:id/cancel", (c) => {
    const me = auth(c);
    const row = db.get<{ status: string }>(
      "SELECT status FROM charges WHERE id = ? AND clinic_id = ?",
      param(c),
      me.clinicId,
    );
    if (!row) throw new HttpError(404, "Cobrança não encontrada.");
    if (row.status !== "pending")
      throw new HttpError(409, "Só cobrança aguardando pagamento pode ser cancelada.");
    db.run("UPDATE charges SET status = 'canceled' WHERE id = ?", param(c));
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
