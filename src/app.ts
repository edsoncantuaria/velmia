import { Hono } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { z } from "zod";
import { createContext, type AppDeps } from "./context.js";
import { PLANS } from "./domain.js";
import { registerAgenda } from "./routes-agenda.js";
import { registerCadastros } from "./routes-cadastros.js";
import { registerExport } from "./routes-export.js";
import { registerCatalogo } from "./routes-catalogo.js";
import { registerConta } from "./routes-conta.js";
import { registerFaturamento } from "./routes-faturamento.js";
import { registerRelatorio } from "./routes-relatorio.js";
import { HttpError, hashPassword, id, nowIso, token, verifyPassword } from "./util.js";

export type { AppDeps } from "./context.js";

/** Nomes que a pessoa reconhece na tela, no lugar do campo técnico, nas mensagens de validação. */
const FIELD_LABELS: Record<string, string> = {
  patientId: "paciente",
  professionalId: "profissional",
  roomId: "sala",
  name: "nome",
  clinicName: "nome da clínica",
  email: "e-mail",
  password: "senha (mínimo 8 caracteres)",
  startsAt: "início",
  endsAt: "fim",
  amountCents: "valor",
  dueDate: "vencimento",
  evolution: "evolução (mínimo 3 letras)",
  reason: "motivo (mínimo 3 letras)",
  appeal: "texto do recurso",
  insuranceId: "convênio",
  procedureId: "procedimento",
  priceCents: "preço",
  paymentDays: "prazo",
  paidOn: "data do recebimento",
  method: "forma de pagamento",
  currentPassword: "senha atual",
};

export function createApp(deps: AppDeps) {
  const ctx = createContext(deps);
  const { db, auth, body, paymentEnv, sendMail, now, startSession } = ctx;
  const app = new Hono();

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400);
    if (err instanceof z.ZodError)
      return c.json(
        {
          error:
            "Confira os campos: " +
            [...new Set(err.issues.map((i) => FIELD_LABELS[i.path.join(".")] ?? i.path.join(".")))].join(
              ", ",
            ),
        },
        400,
      );
    process.stderr.write(String(err) + String.fromCharCode(10));
    return c.json({ error: "Algo falhou aqui dentro. Tente de novo." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true, app: "velmia" }));
  app.get("/api/plans", (c) => c.json({ plans: PLANS }));

  app.post("/api/auth/register", async (c) => {
    const input = await body(
      c,
      z.object({
        clinicName: z.string().trim().min(2).max(120),
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(200),
      }),
    );
    if (db.get("SELECT id FROM users WHERE email = ?", input.email.toLowerCase()))
      throw new HttpError(409, "Já existe conta com esse e-mail. Entre nela.");
    const clinicId = id("cli");
    const userId = id("usr");
    db.tx(() => {
      db.run(
        "INSERT INTO clinics (id, name, plan, created_at) VALUES (?,?, 'essencial', ?)",
        clinicId,
        input.clinicName,
        nowIso(),
      );
      db.run(
        "INSERT INTO users (id, clinic_id, name, email, password_hash, created_at) VALUES (?,?,?,?,?,?)",
        userId,
        clinicId,
        input.name,
        input.email.toLowerCase(),
        hashPassword(input.password),
        nowIso(),
      );
    });
    startSession(c, userId);
    return c.json({ ok: true }, 201);
  });

  app.post("/api/auth/login", async (c) => {
    const input = await body(c, z.object({ email: z.string().trim().email(), password: z.string().min(1) }));
    const user = db.get<{ id: string; passwordHash: string }>(
      "SELECT id, password_hash AS passwordHash FROM users WHERE email = ?",
      input.email.toLowerCase(),
    );
    if (!user || !verifyPassword(input.password, user.passwordHash))
      throw new HttpError(401, "E-mail ou senha não conferem.");
    startSession(c, user.id);
    return c.json({ ok: true });
  });

  app.post("/api/auth/logout", (c) => {
    const cookie = getCookie(c, "velmia_session");
    if (cookie) db.run("DELETE FROM sessions WHERE token = ?", cookie);
    deleteCookie(c, "velmia_session", { path: "/" });
    return c.json({ ok: true });
  });

  app.post("/api/auth/forgot", async (c) => {
    const input = await body(c, z.object({ email: z.string().trim().email() }));
    const user = db.get<{ id: string }>("SELECT id FROM users WHERE email = ?", input.email.toLowerCase());
    if (!user) return c.json({ ok: true });
    const reset = token();
    db.run(
      "INSERT INTO password_resets (token, user_id, expires_at) VALUES (?,?,?)",
      reset,
      user.id,
      new Date(now().getTime() + 3600e3).toISOString(),
    );
    await sendMail(
      input.email.toLowerCase(),
      "Recuperar senha no Velmia",
      `Você pediu para recuperar sua senha.\n\nAbra ${paymentEnv.appUrl}/?reset=${reset} em até 1 hora e escolha uma nova senha.\nSe não foi você, ignore este e-mail.`,
    );
    return c.json({ ok: true });
  });

  app.post("/api/auth/reset", async (c) => {
    const input = await body(
      c,
      z.object({ token: z.string().min(10), password: z.string().min(8).max(200) }),
    );
    const row = db.get<{ userId: string; expiresAt: string; used: number }>(
      "SELECT user_id AS userId, expires_at AS expiresAt, used FROM password_resets WHERE token = ?",
      input.token,
    );
    if (!row || row.used || row.expiresAt < now().toISOString())
      throw new HttpError(400, "Esse link de recuperação venceu. Peça outro.");
    db.tx(() => {
      db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(input.password), row.userId);
      db.run("UPDATE password_resets SET used = 1 WHERE token = ?", input.token);
      db.run("DELETE FROM sessions WHERE user_id = ?", row.userId);
    });
    return c.json({ ok: true });
  });

  app.get("/api/me", (c) => {
    const me = auth(c);
    return c.json({
      name: me.name,
      email: me.email,
      clinicName: me.clinicName,
      plan: me.plan,
      plans: PLANS,
    });
  });

  registerConta(app, ctx);
  registerCadastros(app, ctx);
  registerCatalogo(app, ctx);
  registerAgenda(app, ctx);
  registerFaturamento(app, ctx);
  registerRelatorio(app, ctx);
  registerExport(app, ctx);
  return app;
}
