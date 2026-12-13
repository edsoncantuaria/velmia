import { createSignal, For, onMount, Show } from "solid-js";
import { api, post, todayLocal } from "./api";
import { t, type Key, type Lang } from "./i18n";
import type { Data } from "./types";
import { Logo } from "./ui";
import { LanguagePicker } from "./language-picker";
import { Agenda } from "./views1";
import { Patients, Team } from "./views-patients";
import { Insurances, Records } from "./views2";
import { Billing } from "./views3";
import { PlanView, Report } from "./views-plan";

type View = "agenda" | "patients" | "team" | "records" | "insurances" | "billing" | "report" | "plan";
const NAV: { view: View; key: Key; icon: string }[] = [
  { view: "agenda", key: "agenda", icon: "▦" },
  { view: "patients", key: "patients", icon: "◉" },
  { view: "team", key: "team", icon: "⬡" },
  { view: "records", key: "records", icon: "▤" },
  { view: "insurances", key: "insurances", icon: "▧" },
  { view: "billing", key: "billing", icon: "▥" },
  { view: "report", key: "report", icon: "▩" },
  { view: "plan", key: "plan", icon: "▭" },
];
interface Me {
  name: string;
  email: string;
  clinicName: string;
  plan: string;
}
const emptyData: Data = {
  patients: [],
  professionals: [],
  rooms: [],
  insurances: [],
  procedures: [],
  prices: [],
  appointments: [],
  records: [],
  bills: [],
  glosas: [],
};

export default function App() {
  const [me, setMe] = createSignal<Me | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [view, setView] = createSignal<View>("agenda");
  const [lang, setLang] = createSignal<Lang>((localStorage.getItem("zevra-lang") as Lang) || "pt");
  const [data, setData] = createSignal<Data>(emptyData);
  const [day, setDay] = createSignal(todayLocal());
  const [toast, setToast] = createSignal<{
    message: string;
    error: boolean;
    actionLabel?: string;
    action?: () => void;
  } | null>(null);
  const [moreOpen, setMoreOpen] = createSignal(false);
  const [navSettling, setNavSettling] = createSignal(false);
  const settleNav = () => {
    setNavSettling(false);
    requestAnimationFrame(() => {
      setNavSettling(true);
      setTimeout(() => setNavSettling(false), 260);
    });
  };
  const notify = (message: string, error = false, action?: { label: string; run: () => void }) => {
    setToast({ message, error, actionLabel: action?.label, action: action?.run });
    setTimeout(() => setToast(null), 6000);
  };
  const reload = async () => {
    const [patients, professionals, rooms, insurances, appointments, records, bills] = await Promise.all([
      api<{ patients: Data["patients"] }>("/api/patients"),
      api<{ professionals: Data["professionals"] }>("/api/professionals"),
      api<{ rooms: Data["rooms"] }>("/api/rooms"),
      api<{
        insurances: Data["insurances"];
        procedures: Data["procedures"];
        prices: Data["prices"];
      }>("/api/insurances"),
      api<{ appointments: Data["appointments"] }>(`/api/appointments?day=${day()}`),
      api<{ records: Data["records"] }>("/api/records"),
      api<{ bills: Data["bills"]; glosas: Data["glosas"] }>("/api/bills"),
    ]);
    setData({
      patients: patients.patients,
      professionals: professionals.professionals,
      rooms: rooms.rooms,
      insurances: insurances.insurances,
      procedures: insurances.procedures,
      prices: insurances.prices,
      appointments: appointments.appointments,
      records: records.records,
      bills: bills.bills,
      glosas: bills.glosas,
    });
  };
  const loadMe = async () => {
    try {
      setMe(await api<Me>("/api/me"));
      await reload();
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  };
  onMount(loadMe);
  const changeDay = (next: string) => {
    setDay(next);
    void api<{ appointments: Data["appointments"] }>(`/api/appointments?day=${next}`)
      .then((r) => setData({ ...data(), appointments: r.appointments }))
      .catch((e: Error) => notify(e.message, true));
  };
  const changeLang = (next: string) => {
    setLang(next as Lang);
    localStorage.setItem("zevra-lang", next);
  };
  const logout = async () => {
    await post("/api/auth/logout", {});
    setMe(null);
    setView("agenda");
  };
  const go = (next: View) => {
    setView(next);
    setMoreOpen(false);
  };

  return (
    <div>
      <Show when={toast()}>
        <div class={`toast${toast()!.error ? " error" : ""}`} role="status">
          <span>{toast()!.message}</span>
          <Show when={toast()!.action}>
            <button
              type="button"
              class="toast-action"
              onClick={() => {
                toast()!.action?.();
                setToast(null);
              }}
            >
              {toast()!.actionLabel}
            </button>
          </Show>
        </div>
      </Show>
      <Show when={!loading()} fallback={<p class="loading">Carregando…</p>}>
        <Show
          when={me()}
          fallback={<Landing lang={lang()} changeLang={changeLang} notify={notify} onAuth={loadMe} />}
        >
          <div class="shell">
            <main class="content">
              <header class="content-head">
                <div>
                  <h1>{t(lang(), NAV.find((n) => n.view === view())!.key)}</h1>
                  <p>{me()!.clinicName}</p>
                </div>
                <div class="head-actions">
                  <LanguagePicker label={t(lang(), "language")} value={lang()} onChange={changeLang} />
                </div>
              </header>
              <Show when={view() === "agenda"}>
                <Agenda
                  data={data()}
                  day={day()}
                  setDay={changeDay}
                  reload={reload}
                  notify={notify}
                  onOpenAppointment={settleNav}
                />
              </Show>
              <Show when={view() === "patients"}>
                <Patients data={data()} reload={reload} notify={notify} />
              </Show>
              <Show when={view() === "team"}>
                <Team data={data()} reload={reload} notify={notify} />
              </Show>
              <Show when={view() === "records"}>
                <Records data={data()} reload={reload} notify={notify} />
              </Show>
              <Show when={view() === "insurances"}>
                <Insurances data={data()} reload={reload} notify={notify} />
              </Show>
              <Show when={view() === "billing"}>
                <Billing data={data()} reload={reload} notify={notify} />
              </Show>
              <Show when={view() === "report"}>
                <Report notify={notify} />
              </Show>
              <Show when={view() === "plan"}>
                <PlanView notify={notify} reloadMe={loadMe} />
              </Show>
            </main>
            <aside class="side-nav">
              <div class="brand">
                <Logo />
                <strong>Zevra</strong>
              </div>
              <nav aria-label="Principal">
                <For each={NAV}>
                  {(item) => (
                    <button
                      type="button"
                      class={
                        view() === item.view
                          ? navSettling()
                            ? "nav-item active settling"
                            : "nav-item active"
                          : "nav-item"
                      }
                      onClick={() => go(item.view)}
                    >
                      <span aria-hidden="true">{item.icon}</span>
                      {t(lang(), item.key)}
                    </button>
                  )}
                </For>
              </nav>
              <div class="side-foot">
                <strong>{me()!.name}</strong>
                <small>{me()!.email}</small>
                <button type="button" class="btn ghost" onClick={logout}>
                  {t(lang(), "logout")}
                </button>
              </div>
            </aside>
            <nav class="bottom-bar" aria-label="Principal">
              <For each={NAV.slice(0, 4)}>
                {(item) => (
                  <button
                    type="button"
                    class={view() === item.view ? "bottom-item active" : "bottom-item"}
                    onClick={() => go(item.view)}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    {t(lang(), item.key)}
                  </button>
                )}
              </For>
              <button
                type="button"
                class="bottom-item"
                aria-expanded={moreOpen()}
                onClick={() => setMoreOpen(!moreOpen())}
              >
                <span aria-hidden="true">···</span>
                {t(lang(), "more")}
              </button>
            </nav>
            <Show when={moreOpen()}>
              <div class="more-sheet">
                <For each={NAV.slice(4)}>
                  {(item) => (
                    <button
                      type="button"
                      class={
                        view() === item.view
                          ? navSettling()
                            ? "nav-item active settling"
                            : "nav-item active"
                          : "nav-item"
                      }
                      onClick={() => go(item.view)}
                    >
                      {t(lang(), item.key)}
                    </button>
                  )}
                </For>
                <button type="button" class="nav-item" onClick={logout}>
                  {t(lang(), "logout")}
                </button>
              </div>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}

function Landing(props: {
  lang: Lang;
  changeLang: (v: string) => void;
  notify: (m: string, e?: boolean) => void;
  onAuth: () => Promise<void>;
}) {
  const resetToken = new URLSearchParams(location.search).get("reset") ?? "";
  const [mode, setMode] = createSignal<"login" | "register" | "forgot" | "reset">(
    resetToken ? "reset" : "login",
  );
  const [form, setForm] = createSignal({
    clinicName: "",
    name: "",
    email: "",
    password: "",
  });
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const submit = async () => {
    try {
      if (mode() === "register") await post("/api/auth/register", form());
      else if (mode() === "login")
        await post("/api/auth/login", { email: form().email, password: form().password });
      else if (mode() === "forgot") {
        await post("/api/auth/forgot", { email: form().email });
        props.notify("Se esse e-mail tiver conta, o link de recuperação será enviado.");
        setMode("login");
        return;
      } else {
        await post("/api/auth/reset", { token: resetToken, password: form().password });
        props.notify("Senha trocada. Entre com a nova.");
        history.replaceState(null, "", "/");
        setMode("login");
        return;
      }
      await props.onAuth();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  return (
    <div class="landing">
      <header class="landing-head">
        <span class="brand">
          <Logo />
          <strong>Zevra</strong>
        </span>
        <LanguagePicker label={t(props.lang, "language")} value={props.lang} onChange={props.changeLang} />
      </header>
      <main class="landing-main">
        <section class="landing-copy">
          <h1>Clínica com a agenda, o prontuário e o convênio no mesmo lugar.</h1>
          <p>
            Agendamento sem conflito de profissional ou sala, evolução com anexo, guia pelo preço da tabela e
            glosa acompanhada até a decisão.
          </p>
          <ul class="landing-list">
            <li>Agenda por profissional e sala, com encaixe marcado</li>
            <li>Paciente e profissional com foto</li>
            <li>Convênio, tabela de procedimentos, guias e glosas</li>
            <li>Lembrete de consulta por e-mail</li>
          </ul>
          <div class="landing-grid" aria-hidden="true">
            <div class="landing-row head">
              <span>08:00</span>
              <span>Dra. Marina · Cardiologia</span>
              <span>Sala 1</span>
            </div>
            <div class="landing-row">
              <span>08:30</span>
              <span>Dr. Rafael · Odontologia</span>
              <span>Sala 2</span>
            </div>
            <div class="landing-row">
              <span>09:00</span>
              <span>Dra. Beatriz · Clínica geral</span>
              <span>Sala 3</span>
            </div>
            <div class="landing-row">
              <span>09:20</span>
              <span>Encaixe autorizado</span>
              <span>Sala 1</span>
            </div>
          </div>
        </section>
        <section class="auth-card" aria-label="Conta">
          <h2>
            {mode() === "register"
              ? "Criar conta"
              : mode() === "forgot"
                ? "Recuperar senha"
                : mode() === "reset"
                  ? "Escolher nova senha"
                  : "Entrar na clínica"}
          </h2>
          <Show when={mode() === "register"}>
            <label class="field">
              <span>Nome da clínica</span>
              <input value={form().clinicName} onInput={(e) => set("clinicName")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>Nome</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
          </Show>
          <Show when={mode() !== "reset"}>
            <label class="field">
              <span>E-mail</span>
              <input
                type="email"
                autocomplete="email"
                value={form().email}
                onInput={(e) => set("email")(e.currentTarget.value)}
              />
            </label>
          </Show>
          <Show when={mode() !== "forgot"}>
            <label class="field">
              <span>Senha</span>
              <input
                type="password"
                autocomplete={mode() === "login" ? "current-password" : "new-password"}
                value={form().password}
                onInput={(e) => set("password")(e.currentTarget.value)}
              />
            </label>
          </Show>
          <button type="button" class="btn primary wide" onClick={submit}>
            {mode() === "register"
              ? t(props.lang, "create")
              : mode() === "forgot"
                ? "Pedir link"
                : mode() === "reset"
                  ? "Trocar senha"
                  : t(props.lang, "enter")}
          </button>
          <div class="auth-links">
            <Show when={mode() === "login"}>
              <button type="button" class="link" onClick={() => setMode("register")}>
                Ainda sem conta
              </button>
              <button type="button" class="link" onClick={() => setMode("forgot")}>
                Recuperar senha
              </button>
            </Show>
            <Show when={mode() !== "login"}>
              <button type="button" class="link" onClick={() => setMode("login")}>
                Já tem conta?
              </button>
            </Show>
          </div>
        </section>
      </main>
      <footer class="landing-foot">
        Zevra · agenda, prontuário, convênios e faturamento para clínicas médicas e odontológicas.
      </footer>
    </div>
  );
}
