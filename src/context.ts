import { getCookie } from "hono/cookie";
import { z } from "zod";
import type { Db } from "./db.js";
import { makeSender, mailEnvFrom, type MailEnv, type SendMail } from "./mail.js";
import { paymentEnvFrom, type PaymentEnv } from "./payments.js";
import { HttpError } from "./util.js";

export interface AppDeps {
  db: Db;
  mailEnv?: MailEnv;
  paymentEnv?: PaymentEnv;
  sendMail?: SendMail;
  fetchFn?: typeof fetch;
  now?: () => Date;
}
export interface SessionUser {
  userId: string;
  clinicId: string;
  name: string;
  email: string;
  clinicName: string;
  plan: string;
}
export const str = (max = 300) => z.string().trim().max(max).default("");
export const money = z.number().int().min(0).max(100_000_000);

export function createContext(deps: AppDeps) {
  const db = deps.db;
  const mailEnv = deps.mailEnv ?? mailEnvFrom();
  const paymentEnv = deps.paymentEnv ?? paymentEnvFrom();
  const sendMail = deps.sendMail ?? makeSender(mailEnv);
  const now = deps.now ?? (() => new Date());
  const auth = (c: { req: { header: (n: string) => string | undefined } }): SessionUser => {
    const cookie = getCookie(c as never, "zevra_session");
    if (!cookie) throw new HttpError(401, "Entre na sua conta para continuar.");
    const row = db.get<SessionUser & { expiresAt: string }>(
      `SELECT u.id AS userId, u.clinic_id AS clinicId, u.name, u.email,
       cl.name AS clinicName, cl.plan, s.expires_at AS expiresAt
       FROM sessions s JOIN users u ON u.id = s.user_id
       JOIN clinics cl ON cl.id = u.clinic_id WHERE s.token = ?`,
      cookie,
    );
    if (!row || row.expiresAt < now().toISOString())
      throw new HttpError(401, "Sua sessão venceu. Entre de novo.");
    return row;
  };
  const body = async <T>(
    c: { req: { json: () => Promise<unknown> } },
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  ): Promise<T> => schema.parse(await c.req.json().catch(() => ({})));
  const param = (c: { req: { param: (name: string) => string | undefined } }): string =>
    c.req.param("id") ?? "";
  const own = (table: string, rowId: string, clinicId: string) => {
    const row = db.get(`SELECT id FROM ${table} WHERE id = ? AND clinic_id = ?`, rowId, clinicId);
    if (!row) throw new HttpError(404, "Não encontrei esse registro na sua clínica.");
  };
  return { deps, db, mailEnv, paymentEnv, sendMail, now, auth, body, param, own };
}
export type Context = ReturnType<typeof createContext>;
