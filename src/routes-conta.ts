import type { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { z } from "zod";
import type { Context } from "./context.js";
import { HttpError, hashPassword, verifyPassword } from "./util.js";

/** Conta de quem está logado: nomes exibidos e troca de senha sem depender de e-mail. */
export function registerConta(app: Hono, ctx: Context) {
  const { db, auth, body } = ctx;
  app.put("/api/me", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        name: z.string().trim().min(2).max(120),
        clinicName: z.string().trim().min(2).max(120),
      }),
    );
    db.tx(() => {
      db.run("UPDATE users SET name = ? WHERE id = ?", input.name, me.userId);
      db.run("UPDATE clinics SET name = ? WHERE id = ?", input.clinicName, me.clinicId);
    });
    return c.json({ ok: true });
  });
  app.post("/api/me/password", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({ currentPassword: z.string().min(1), password: z.string().min(8).max(200) }),
    );
    const user = db.get<{ passwordHash: string }>(
      "SELECT password_hash AS passwordHash FROM users WHERE id = ?",
      me.userId,
    )!;
    if (!verifyPassword(input.currentPassword, user.passwordHash))
      throw new HttpError(400, "A senha atual não confere.");
    db.tx(() => {
      db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(input.password), me.userId);
      // Quem estava logado em outro aparelho precisa entrar de novo; a sessão atual continua.
      db.run(
        "DELETE FROM sessions WHERE user_id = ? AND token != ?",
        me.userId,
        getCookie(c, "velmia_session") ?? "",
      );
    });
    return c.json({ ok: true });
  });
}
