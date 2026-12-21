import { createSignal, Show } from "solid-js";
import { post } from "./api";
import { t, type Lang } from "./i18n";
import { useBusy } from "./ui";

type Mode = "login" | "register" | "forgot" | "reset";

/** Folha de acesso: entrar, criar conta, recuperar e trocar senha (link de uso único por e-mail). */
export function AuthSheet(props: {
  lang: Lang;
  notify: (m: string, e?: boolean) => void;
  onAuth: () => Promise<void>;
}) {
  const resetToken = new URLSearchParams(location.search).get("reset") ?? "";
  const [mode, setMode] = createSignal<Mode>(resetToken ? "reset" : "login");
  const [form, setForm] = createSignal({ clinicName: "", name: "", email: "", password: "" });
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [sending, guard] = useBusy();
  const [failed, setFailed] = createSignal(false);
  const empty = (key: "email" | "password") => failed() && !form()[key].trim();
  const submit = guard(async () => {
    try {
      if (mode() === "register") await post("/api/auth/register", form());
      else if (mode() === "login")
        await post("/api/auth/login", { email: form().email, password: form().password });
      else if (mode() === "forgot") {
        await post("/api/auth/forgot", { email: form().email });
        props.notify(t(props.lang, "forgotSent"));
        setMode("login");
        return;
      } else {
        await post("/api/auth/reset", { token: resetToken, password: form().password });
        props.notify(t(props.lang, "resetDone"));
        history.replaceState(null, "", "/");
        setMode("login");
        return;
      }
      await props.onAuth();
    } catch (e) {
      setFailed(true);
      props.notify((e as Error).message, true);
    }
  });
  const title = () =>
    ({
      register: t(props.lang, "authRegisterTitle"),
      forgot: t(props.lang, "authForgotTitle"),
      reset: t(props.lang, "authResetTitle"),
      login: t(props.lang, "authLoginTitle"),
    })[mode()];
  const cta = () =>
    ({
      register: t(props.lang, "create"),
      forgot: t(props.lang, "sendLink"),
      reset: t(props.lang, "changePassword"),
      login: t(props.lang, "enterClinic"),
    })[mode()];
  return (
    <section class="auth-sheet" aria-label={title()}>
      <div class="auth-sheet-head">
        <h2>{title()}</h2>
        <div class="auth-links">
          <Show when={mode() === "login"}>
            <button type="button" class="link" onClick={() => setMode("register")}>
              {t(props.lang, "noAccount")}
            </button>
            <button type="button" class="link" onClick={() => setMode("forgot")}>
              {t(props.lang, "forgotLink")}
            </button>
          </Show>
          <Show when={mode() !== "login"}>
            <button type="button" class="link" onClick={() => setMode("login")}>
              {t(props.lang, "hasAccount")}
            </button>
          </Show>
        </div>
      </div>
      <form
        class={`auth-form${mode() === "register" ? " is-register" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Show when={mode() === "register"}>
          <label class="field">
            <span>{t(props.lang, "clinicNameLabel")}</span>
            <input value={form().clinicName} onInput={(e) => set("clinicName")(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>{t(props.lang, "nameLabel")}</span>
            <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
          </label>
        </Show>
        <Show when={mode() !== "reset"}>
          <label class="field">
            <span>{t(props.lang, "emailLabel")}</span>
            <input
              type="email"
              aria-invalid={empty("email") ? "true" : undefined}
              autocomplete="email"
              value={form().email}
              onInput={(e) => set("email")(e.currentTarget.value)}
            />
          </label>
        </Show>
        <Show when={mode() !== "forgot"}>
          <label class="field">
            <span>{t(props.lang, "passwordLabel")}</span>
            <input
              type="password"
              aria-invalid={empty("password") ? "true" : undefined}
              autocomplete={mode() === "login" ? "current-password" : "new-password"}
              value={form().password}
              onInput={(e) => set("password")(e.currentTarget.value)}
            />
          </label>
        </Show>
        <button type="submit" class="btn primary auth-submit" disabled={sending()}>
          {cta()}
        </button>
      </form>
    </section>
  );
}
