import { createSignal, For, onMount, Show } from "solid-js";
import { api, post, todayLocal } from "./api";
import { t, type Lang } from "./i18n";
import type { Data } from "./types";
import { Avatar } from "./ui";
import { Agenda } from "./agenda";
import { Landing } from "./landing";
import { BottomNav, NAV, Rail, type View } from "./nav";
import { Patients, Team } from "./views-patients";
import { Insurances, Records } from "./views2";
import { Billing } from "./views3";
import { PlanView, Report } from "./views-plan";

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

/** Toast com ação opcional; fecha sozinho depois de seis segundos. */
interface ToastState {
  message: string;
  error: boolean;
  actionLabel?: string;
  action?: () => void;
}

export default function App() {
  const [me, setMe] = createSignal<Me | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [view, setView] = createSignal<View>("agenda");
  const [lang, setLang] = createSignal<Lang>((localStorage.getItem("velmia-lang") as Lang) || "pt");
  const [data, setData] = createSignal<Data>(emptyData);
  const [day, setDay] = createSignal(todayLocal());
  const [toast, setToast] = createSignal<ToastState | null>(null);
  const [globalQuery, setGlobalQuery] = createSignal("");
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
  const navCount = (itemView: View) => {
    if (itemView === "agenda")
      return data().appointments.filter((a) => a.status === "agendado" || a.status === "confirmado").length;
    if (itemView === "billing")
      return data().bills.filter((b) => b.status === "vencida" || b.status === "glosada").length;
    return 0;
  };
  const searchResults = () => {
    const q = globalQuery().trim().toLowerCase();
    if (q.length < 2) return [];
    return data()
      .patients.filter((patient) => patient.name.toLowerCase().includes(q))
      .slice(0, 5);
  };
  const showGlobalSearch = () => view() !== "agenda" && view() !== "patients";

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
            <Rail
              lang={lang()}
              view={view()}
              go={setView}
              count={navCount}
              name={me()!.name}
              clinic={me()!.clinicName}
              changeLang={changeLang}
              logout={logout}
            />
            <main class="content">
              <header class="content-head">
                <div>
                  <h1>{t(lang(), NAV.find((n) => n.view === view())!.key)}</h1>
                  <p>{me()!.clinicName}</p>
                </div>
                <Show when={showGlobalSearch()}>
                  <div class="head-search">
                    <input
                      type="search"
                      placeholder={t(lang(), "searchPatient")}
                      aria-label={t(lang(), "globalSearch")}
                      value={globalQuery()}
                      onInput={(e) => setGlobalQuery(e.currentTarget.value)}
                    />
                    <Show when={searchResults().length}>
                      <div class="head-search-results">
                        <For each={searchResults()}>
                          {(patient) => (
                            <button
                              type="button"
                              onClick={() => {
                                setGlobalQuery("");
                                setView("patients");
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
                </Show>
              </header>
              <Show when={view() === "agenda"}>
                <Agenda data={data()} day={day()} setDay={changeDay} reload={reload} notify={notify} />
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
            <BottomNav
              lang={lang()}
              view={view()}
              go={setView}
              count={navCount}
              changeLang={changeLang}
              logout={logout}
            />
          </div>
        </Show>
      </Show>
    </div>
  );
}
