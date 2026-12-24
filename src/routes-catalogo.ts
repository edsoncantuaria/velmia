import type { Hono } from "hono";
import { z } from "zod";
import { money, str, type Context } from "./context.js";
import { HttpError, id, nowIso } from "./util.js";

const roomSchema = z.object({ name: z.string().trim().min(1).max(120), kind: str(80) });
const insuranceSchema = z.object({
  name: z.string().trim().min(2).max(160),
  ansCode: str(30),
  paymentDays: z.number().int().min(0).max(365).default(30),
});
const procedureSchema = z.object({
  code: str(30),
  name: z.string().trim().min(2).max(200),
  basePriceCents: money.default(0),
});

/** Onde cada cadastro do catálogo é citado; com uso, só dá para arquivar. */
const USES = {
  rooms: [["appointments", "room_id"]],
  insurances: [
    ["patients", "insurance_id"],
    ["appointments", "insurance_id"],
    ["bills", "insurance_id"],
  ],
  procedures: [["appointments", "procedure_id"]],
} as const;
type Catalog = keyof typeof USES;

/** Salas, convênios, procedimentos e tabela de preços. */
export function registerCatalogo(app: Hono, ctx: Context) {
  const { db, auth, body, param, own } = ctx;

  app.get("/api/rooms", (c) => {
    const me = auth(c);
    return c.json({
      rooms: db.all(
        "SELECT id, name, kind, archived_at AS archivedAt FROM rooms WHERE clinic_id = ? ORDER BY name",
        me.clinicId,
      ),
    });
  });
  app.post("/api/rooms", async (c) => {
    const me = auth(c);
    const input = await body(c, roomSchema);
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
  app.put("/api/rooms/:id", async (c) => {
    const me = auth(c);
    own("rooms", param(c), me.clinicId);
    const input = await body(c, roomSchema);
    db.run("UPDATE rooms SET name = ?, kind = ? WHERE id = ?", input.name, input.kind, param(c));
    return c.json({ ok: true });
  });

  app.get("/api/insurances", (c) => {
    const me = auth(c);
    return c.json({
      insurances: db.all(
        `SELECT id, name, ans_code AS ansCode, payment_days AS paymentDays, archived_at AS archivedAt
        FROM insurances WHERE clinic_id = ? ORDER BY name`,
        me.clinicId,
      ),
      procedures: db.all(
        `SELECT id, code, name, base_price_cents AS basePriceCents, archived_at AS archivedAt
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
    const input = await body(c, insuranceSchema);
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
  app.put("/api/insurances/:id", async (c) => {
    const me = auth(c);
    own("insurances", param(c), me.clinicId);
    const input = await body(c, insuranceSchema);
    db.run(
      "UPDATE insurances SET name = ?, ans_code = ?, payment_days = ? WHERE id = ?",
      input.name,
      input.ansCode,
      input.paymentDays,
      param(c),
    );
    return c.json({ ok: true });
  });
  app.post("/api/procedures", async (c) => {
    const me = auth(c);
    const input = await body(c, procedureSchema);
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
  app.put("/api/procedures/:id", async (c) => {
    const me = auth(c);
    own("procedures", param(c), me.clinicId);
    const input = await body(c, procedureSchema);
    db.run(
      "UPDATE procedures SET code = ?, name = ?, base_price_cents = ? WHERE id = ?",
      input.code,
      input.name,
      input.basePriceCents,
      param(c),
    );
    return c.json({ ok: true });
  });
  app.put("/api/insurance-prices", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({ insuranceId: z.string().min(1), procedureId: z.string().min(1), priceCents: money }),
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
  app.delete("/api/insurance-prices/:id", (c) => {
    const me = auth(c);
    own("insurance_prices", param(c), me.clinicId);
    db.run("DELETE FROM insurance_prices WHERE id = ?", param(c));
    return c.json({ ok: true });
  });

  for (const table of Object.keys(USES) as Catalog[]) {
    app.post(`/api/${table}/:id/archive`, async (c) => {
      const me = auth(c);
      own(table, param(c), me.clinicId);
      const input = await body(c, z.object({ archived: z.boolean() }));
      db.run(`UPDATE ${table} SET archived_at = ? WHERE id = ?`, input.archived ? nowIso() : "", param(c));
      return c.json({ ok: true });
    });
    app.delete(`/api/${table}/:id`, (c) => {
      const me = auth(c);
      own(table, param(c), me.clinicId);
      if (USES[table].some(([ref, column]) => db.get(`SELECT id FROM ${ref} WHERE ${column} = ?`, param(c))))
        throw new HttpError(409, "Esse cadastro já foi usado e não pode ser excluído. Arquive.");
      db.tx(() => {
        if (table === "insurances") db.run("DELETE FROM insurance_prices WHERE insurance_id = ?", param(c));
        if (table === "procedures") db.run("DELETE FROM insurance_prices WHERE procedure_id = ?", param(c));
        db.run(`DELETE FROM ${table} WHERE id = ?`, param(c));
      });
      return c.json({ ok: true });
    });
  }
}
