import { createSignal, For, onMount, Show } from "solid-js";
import { api, post, todayLocal } from "./api";
import { t, type Key, type Lang } from "./i18n";
import type { Data } from "./types";
import { Avatar, Info, Logo } from "./ui";
import { LanguagePicker } from "./language-picker";
import { Agenda } from "./views1";
import { Patients, Team } from "./views-patients";
import { Insurances, Records } from "./views2";
import { Billing } from "./views3";
import { PlanView, Report } from "./views-plan";

type View = "agenda" | "patients" | "team" | "records" | "insurances" | "billing" | "report" | "plan";
const NAV: { view: View; key: Key; icon: string; group: Key }[] = [
  { view: "agenda", key: "agenda", icon: "▦", group: "groupOperation" },
  { view: "patients", key: "patients", icon: "◉", group: "groupOperation" },
  { view: "team", key: "team", icon: "⬡", group: "groupOperation" },
  { view: "records", key: "records", icon: "▤", group: "groupClinical" },
  { view: "insurances", key: "insurances", icon: "▧", group: "groupFinance" },
  { view: "billing", key: "billing", icon: "▥", group: "groupFinance" },
  { view: "report", key: "report", icon: "▩", group: "groupFinance" },
  { view: "plan", key: "plan", icon: "▭", group: "groupAccount" },
];
const NAV_GROUPS: Key[] = ["groupOperation", "groupClinical", "groupFinance", "groupAccount"];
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
  const [lang, setLang] = createSignal<Lang>((localStorage.getItem("velmia-lang") as Lang) || "pt");
  const [data, setData] = createSignal<Data>(emptyData);
  const [day, setDay] = createSignal(todayLocal());
  const [toast, setToast] = createSignal<{
    message: string;
    error: boolean;
    actionLabel?: string;
    action?: () => void;
  } | null>(null);
  const [moreOpen, setMoreOpen] = createSignal(false);
  const [scheduleSignal, setScheduleSignal] = createSignal(0);
  const [globalQuery, setGlobalQuery] = createSignal("");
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
    localStorage.setItem("velmia-lang", next);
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
  const navCount = (itemView: View) => {
    if (itemView === "agenda")
      return data().appointments.filter((a) => a.status === "agendado" || a.status === "confirmado").length;
    if (itemView === "billing")
      return data().bills.filter((b) => b.status === "vencida" || b.status === "glosada").length;
    return 0;
  };
  const dayAppointments = () =>
    data()
      .appointments.slice()
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const nextAppointmentId = () => {
    const now = new Date();
    const stamp = `${todayLocal()}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return dayAppointments().find(
      (a) => a.startsAt >= stamp && a.status !== "cancelado" && a.status !== "atendido",
    )?.id;
  };
  const calendarCells = () => {
    const [year, month] = day().split("-").map(Number);
    const first = new Date(year, month - 1, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(year, month - 1, i - startOffset + 1);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      return { iso, label: date.getDate(), inMonth: date.getMonth() === month - 1 };
    }).filter((cell, i) => i < 35 || cell.inMonth || daysInMonth + startOffset > 35);
  };
  const monthLabel = () =>
    new Intl.DateTimeFormat(lang() === "pt" ? "pt-BR" : lang() === "es" ? "es" : "en", {
      month: "long",
      year: "numeric",
    }).format(new Date(`${day()}T12:00:00`));
  const shiftMonth = (delta: number) => {
    const [year, month, date] = day().split("-").map(Number);
    const next = new Date(year, month - 1 + delta, Math.min(date, 28));
    changeDay(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`,
    );
  };
  const searchResults = () => {
    const q = globalQuery().trim().toLowerCase();
    if (q.length < 2) return [];
    return data()
      .patients.filter((patient) => patient.name.toLowerCase().includes(q))
      .slice(0, 5);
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
              </header>
              <Show when={view() === "agenda"}>
                <Agenda
                  data={data()}
                  day={day()}
                  setDay={changeDay}
                  reload={reload}
                  notify={notify}
                  onOpenAppointment={settleNav}
                  openSignal={scheduleSignal()}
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
              <div class="side-top">
                <button type="button" class="brand brand-btn" onClick={() => go("agenda")}>
                  <Logo />
                  <strong>Velmia</strong>
                </button>
                <div class="side-search">
                  <input
                    type="search"
                    placeholder={t(lang(), "searchPatient")}
                    aria-label={t(lang(), "globalSearch")}
                    value={globalQuery()}
                    onInput={(e) => setGlobalQuery(e.currentTarget.value)}
                  />
                  <Show when={searchResults().length}>
                    <div class="side-search-results">
                      <For each={searchResults()}>
                        {(patient) => (
                          <button
                            type="button"
                            onClick={() => {
                              setGlobalQuery("");
                              go("patients");
                            }}
                          >
                            <Avatar photo={patient.photo} name={patient.name} />
                            <span>{patient.name}</span>
                          </button>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
                <button
                  type="button"
                  class="btn primary side-cta"
                  onClick={() => {
                    go("agenda");
                    setScheduleSignal(scheduleSignal() + 1);
                  }}
                >
                  <span aria-hidden="true">+</span> {t(lang(), "scheduleVisit")}
                </button>
              </div>
              <div class="side-scroll">
                <nav aria-label="Principal">
                  <For each={NAV_GROUPS}>
                    {(group) => (
                      <div class="nav-group">
                        <p class="nav-group-label">{t(lang(), group)}</p>
                        <For each={NAV.filter((item) => item.group === group)}>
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
                              aria-current={view() === item.view ? "page" : undefined}
                              onClick={() => go(item.view)}
                            >
                              <span class="nav-icon" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span class="nav-label">{t(lang(), item.key)}</span>
                              <Show when={navCount(item.view) > 0}>
                                <span class="nav-count num">{navCount(item.view)}</span>
                              </Show>
                            </button>
                          )}
                        </For>
                      </div>
                    )}
                  </For>
                </nav>
                <section class="tempo-widget" aria-label={t(lang(), "dayAgenda")}>
                  <div class="tempo-head">
                    <p class="nav-group-label">{t(lang(), "dayAgenda")}</p>
                    <button type="button" class="tempo-link" onClick={() => go("agenda")}>
                      {t(lang(), "viewAgenda")}
                    </button>
                  </div>
                  <div class="mini-cal-head">
                    <strong>{monthLabel()}</strong>
                    <span>
                      <button type="button" aria-label="Mês anterior" onClick={() => shiftMonth(-1)}>
                        ‹
                      </button>
                      <button type="button" aria-label="Próximo mês" onClick={() => shiftMonth(1)}>
                        ›
                      </button>
                    </span>
                  </div>
                  <div class="mini-cal" role="grid" aria-label={monthLabel()}>
                    <For each={calendarCells()}>
                      {(cell) => (
                        <button
                          type="button"
                          class={`mini-day${cell.inMonth ? "" : " outside"}${cell.iso === day() ? " selected" : ""}${cell.iso === todayLocal() ? " today" : ""}`}
                          aria-label={cell.iso}
                          aria-pressed={cell.iso === day()}
                          onClick={() => {
                            changeDay(cell.iso);
                            go("agenda");
                          }}
                        >
                          <span class="num">{cell.label}</span>
                          <Show when={cell.iso === day() && dayAppointments().length}>
                            <span class="mini-dot" aria-hidden="true" />
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                  <button type="button" class="tempo-today" onClick={() => changeDay(todayLocal())}>
                    {t(lang(), "today")}
                  </button>
                  <div class="tempo-list">
                    <Show
                      when={dayAppointments().length}
                      fallback={<p class="tempo-empty">{t(lang(), "noVisitsDay")}</p>}
                    >
                      <For each={dayAppointments().slice(0, 4)}>
                        {(apt) => (
                          <button
                            type="button"
                            class={`tempo-item${apt.id === nextAppointmentId() ? " next" : ""}`}
                            onClick={() => go("agenda")}
                          >
                            <span class="tempo-time num">{apt.startsAt.slice(11)}</span>
                            <Avatar photo={apt.patientPhoto} name={apt.patientName} />
                            <span class="tempo-patient">
                              <strong>{apt.patientName}</strong>
                              <small>{apt.professionalName}</small>
                            </span>
                          </button>
                        )}
                      </For>
                    </Show>
                  </div>
                </section>
              </div>
              <div class="side-foot">
                <div class="side-user">
                  <Avatar photo="" name={me()!.name} />
                  <span>
                    <strong>{me()!.name}</strong>
                    <small>{me()!.clinicName}</small>
                  </span>
                </div>
                <div class="side-foot-actions">
                  <LanguagePicker label={t(lang(), "language")} value={lang()} onChange={changeLang} />
                  <button type="button" class="btn ghost side-logout" onClick={logout}>
                    {t(lang(), "logout")}
                  </button>
                </div>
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
                <div class="more-lang">
                  <LanguagePicker label={t(lang(), "language")} value={lang()} onChange={changeLang} />
                </div>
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
  const [linkedVisit, setLinkedVisit] = createSignal(false);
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
      props.notify((e as Error).message, true);
    }
  };
  const authTitle = () =>
    mode() === "register"
      ? t(props.lang, "authRegisterTitle")
      : mode() === "forgot"
        ? t(props.lang, "authForgotTitle")
        : mode() === "reset"
          ? t(props.lang, "authResetTitle")
          : t(props.lang, "authLoginTitle");
  const authCta = () =>
    mode() === "register"
      ? t(props.lang, "create")
      : mode() === "forgot"
        ? t(props.lang, "sendLink")
        : mode() === "reset"
          ? t(props.lang, "changePassword")
          : t(props.lang, "enterClinic");

  return (
    <div class="landing">
      <header class="landing-head">
        <span class="brand">
          <Logo />
          <strong>Velmia</strong>
        </span>
        <LanguagePicker label={t(props.lang, "language")} value={props.lang} onChange={props.changeLang} />
      </header>

      <main class="landing-main">
        <section class="landing-intro">
          <p class="landing-eyebrow">
            <span class="eyebrow-dot" aria-hidden="true" />
            {t(props.lang, "landingEyebrow")}
          </p>
          <h1>{t(props.lang, "landingTitle")}</h1>
          <p class="landing-sub">{t(props.lang, "landingSub")}</p>
        </section>

        <section class="ruler-stage" aria-label={t(props.lang, "agenda")}>
          <div class="ruler-pulse-track" aria-hidden="true">
            <span class="ruler-pulse-line" />
          </div>

          <div class="ruler-grid">
            <div class="ruler-head-cell hour-head">{t(props.lang, "hourCol")}</div>
            <div class="ruler-head-cell">
              <strong>Dra. Marina</strong>
              <span>
                {t(props.lang, "specCardio")} · {t(props.lang, "room1")}
              </span>
            </div>
            <div class="ruler-head-cell">
              <strong>Dr. Rafael</strong>
              <span>
                {t(props.lang, "specOdonto")} · {t(props.lang, "room2")}
              </span>
            </div>
            <div class="ruler-head-cell">
              <strong>Dra. Beatriz</strong>
              <span>
                {t(props.lang, "specGeneral")} · {t(props.lang, "room3")}
              </span>
            </div>

            <div class="ruler-hour num">08:00</div>
            <div class="ruler-cell">
              <button
                type="button"
                class={`visit-block${linkedVisit() ? " linked" : ""}`}
                aria-pressed={linkedVisit()}
                onClick={() => setLinkedVisit(!linkedVisit())}
              >
                <span class="visit-top">
                  <strong class="num">08:00–08:40</strong>
                  <span class="visit-room">{t(props.lang, "room1")}</span>
                </span>
                <span class="visit-patient">Ana Beatriz Costa</span>
                <span class="visit-status status-ok">
                  <span aria-hidden="true">✓</span> {t(props.lang, "statusDone")}
                </span>
              </button>
            </div>
            <div class="ruler-cell empty-slot" />
            <div class="ruler-cell empty-slot" />

            <div class="ruler-hour num">08:30</div>
            <div class="ruler-cell empty-slot" />
            <div class="ruler-cell">
              <div class="visit-block">
                <span class="visit-top">
                  <strong class="num">08:30–09:10</strong>
                  <span class="visit-room">{t(props.lang, "room2")}</span>
                </span>
                <span class="visit-patient">Carlos Eduardo Melo</span>
                <span class="visit-status status-confirmed">
                  <span aria-hidden="true">●</span> {t(props.lang, "statusConfirmed")}
                </span>
              </div>
            </div>
            <div class="ruler-cell empty-slot" />

            <div class="ruler-hour num">09:00</div>
            <div class="ruler-cell empty-slot" />
            <div class="ruler-cell empty-slot" />
            <div class="ruler-cell">
              <div class="visit-block">
                <span class="visit-top">
                  <strong class="num">09:00–09:30</strong>
                  <span class="visit-room">{t(props.lang, "room3")}</span>
                </span>
                <span class="visit-patient">Fernanda Rocha</span>
                <span class="visit-status status-confirmed">
                  <span aria-hidden="true">●</span> {t(props.lang, "statusConfirmed")}
                </span>
              </div>
            </div>

            <div class="ruler-hour active-hour num">09:20</div>
            <div class="ruler-cell fitin-slot">
              <span class="fitin-ghost" aria-hidden="true">
                {t(props.lang, "openSlotHint")}
              </span>
              <div class="visit-block fitin-block">
                <span class="visit-top">
                  <strong>{t(props.lang, "fitInTitle")}</strong>
                  <span class="visit-room">{t(props.lang, "room1")}</span>
                </span>
                <span class="visit-patient">{t(props.lang, "fitInPatient")}</span>
                <span class="visit-status status-fitin">
                  <span aria-hidden="true">↗</span> {t(props.lang, "statusFitIn")}
                </span>
              </div>
            </div>
            <div class="ruler-cell empty-slot" />
            <div class="ruler-cell empty-slot" />
          </div>

          <div class="ruler-mobile" aria-label={t(props.lang, "landingEyebrow")}>
            <div class="m-ruler-row">
              <span class="m-hour num">08:00</span>
              <div class="visit-block">
                <span class="visit-top">
                  <strong>Dra. Marina</strong>
                  <span class="visit-room">{t(props.lang, "room1")}</span>
                </span>
                <span class="visit-patient">Ana Beatriz Costa</span>
                <span class="visit-status status-ok">
                  <span aria-hidden="true">✓</span> {t(props.lang, "statusDone")}
                </span>
              </div>
            </div>
            <div class="m-ruler-row">
              <span class="m-hour num">08:30</span>
              <div class="visit-block">
                <span class="visit-top">
                  <strong>Dr. Rafael</strong>
                  <span class="visit-room">{t(props.lang, "room2")}</span>
                </span>
                <span class="visit-patient">Carlos Eduardo Melo</span>
                <span class="visit-status status-confirmed">
                  <span aria-hidden="true">●</span> {t(props.lang, "statusConfirmed")}
                </span>
              </div>
            </div>
            <div class="m-ruler-row">
              <span class="m-hour num">09:00</span>
              <div class="visit-block">
                <span class="visit-top">
                  <strong>Dra. Beatriz</strong>
                  <span class="visit-room">{t(props.lang, "room3")}</span>
                </span>
                <span class="visit-patient">Fernanda Rocha</span>
                <span class="visit-status status-confirmed">
                  <span aria-hidden="true">●</span> {t(props.lang, "statusConfirmed")}
                </span>
              </div>
            </div>
            <div class="m-ruler-row active-row">
              <span class="m-hour active-hour num">09:20</span>
              <div class="fitin-slot">
                <span class="fitin-ghost" aria-hidden="true">
                  {t(props.lang, "openSlotHint")}
                </span>
                <div class="visit-block fitin-block">
                  <span class="visit-top">
                    <strong>{t(props.lang, "fitInTitle")}</strong>
                    <span class="visit-room">{t(props.lang, "room1")}</span>
                  </span>
                  <span class="visit-patient">Dra. Marina · {t(props.lang, "fitInPatient")}</span>
                  <span class="visit-status status-fitin">
                    <span aria-hidden="true">↗</span> {t(props.lang, "statusFitIn")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <section class="auth-sheet" aria-label={authTitle()}>
            <div class="auth-sheet-head">
              <h2>{authTitle()}</h2>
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
                  <input
                    value={form().clinicName}
                    onInput={(e) => set("clinicName")(e.currentTarget.value)}
                  />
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
                    autocomplete={mode() === "login" ? "current-password" : "new-password"}
                    value={form().password}
                    onInput={(e) => set("password")(e.currentTarget.value)}
                  />
                </label>
              </Show>
              <button type="submit" class="btn primary auth-submit">
                {authCta()}
              </button>
            </form>
          </section>
        </section>

        <section
          class={`billing-ledger${linkedVisit() ? " is-linked" : ""}`}
          aria-label={t(props.lang, "billingFlowTitle")}
        >
          <div class="ledger-head">
            <div class="ledger-title">
              <h2>{t(props.lang, "billingFlowTitle")}</h2>
              <Info text={t(props.lang, "billingFlowInfo")} />
            </div>
            <span class="sample-pill">{t(props.lang, "sampleTag")}</span>
          </div>

          <ol class="ledger-lines">
            <li class="ledger-line">
              <span class="ledger-step num">01</span>
              <strong class="ledger-code num">GUIA-00001</strong>
              <span class="ledger-detail">
                08:00 · Dra. Marina · {t(props.lang, "sampleInsurer")} · {t(props.lang, "sampleProcedure")}
              </span>
              <span class="ledger-badge badge-claim">
                <span aria-hidden="true">●</span> {t(props.lang, "stepClaim")}
              </span>
            </li>
            <li class="ledger-line">
              <span class="ledger-step num">02</span>
              <strong class="ledger-code num">GLOSA-01</strong>
              <span class="ledger-detail">GUIA-00001 · {t(props.lang, "sampleDenialReason")}</span>
              <span class="ledger-badge badge-denial">
                <span aria-hidden="true">▲</span> {t(props.lang, "stepDenial")}
              </span>
            </li>
            <li class="ledger-line">
              <span class="ledger-step num">03</span>
              <strong class="ledger-code num">RECURSO-01</strong>
              <span class="ledger-detail">GLOSA-01 · {t(props.lang, "sampleAppealDetail")}</span>
              <span class="ledger-badge badge-appeal">
                <span aria-hidden="true">✓</span> {t(props.lang, "stepAppeal")}
              </span>
            </li>
          </ol>
        </section>
      </main>

      <footer class="landing-foot">{t(props.lang, "landingFoot")}</footer>
    </div>
  );
}
