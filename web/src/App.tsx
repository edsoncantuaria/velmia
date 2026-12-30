import { batch, createSignal, For, onMount, Show } from "solid-js";
import { api, ApiError, post } from "./api";
import { t, type Lang } from "./i18n";
import { lang, setLang, tr } from "./lang";
import { ClinicContext } from "./clinic-context";
import { createClinicData } from "./clinic-data";
import { useDismiss } from "./layers";
import { LoadState } from "./load-state";
import { createToast, ToastRegion } from "./toast";
import { Avatar } from "./ui";
import { Agenda } from "./agenda";
import { Landing } from "./landing";
import { BottomNav, NAV, Rail, type View } from "./nav";
import { Patients } from "./views-patients";
import { Records } from "./views2";
import { Insurances } from "./views-insurances";
import { Team } from "./views-team";
import { AccountModal } from "./account-modal";
import { AccountMenu, type AccountMenuProps } from "./account-menu";
import { PatientFile } from "./patient-file";
import { matchesPatient } from "./options";
import { Billing } from "./views3";
import { PlanView, Report } from "./views-plan";
import type { Plan } from "./types";

interface Me {
  name: string;
  email: string;
  clinicName: string;
  plan: string;
  plans: Plan[];
}

export default function App() {
  const [me, setMe] = createSignal<Me | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [bootError, setBootError] = createSignal("");
  const [view, setView] = createSignal<View>("agenda");
  const [globalQuery, setGlobalQuery] = createSignal("");
  /** Atalho entre telas: o que a próxima tela deve abrir já preenchido. */
  const [intent, setIntent] = createSignal({ patientId: "", appointmentId: "" });
  const [fileOf, setFileOf] = createSignal("");
  const [account, setAccount] = createSignal(false);
  const toasts = createToast();
  const notify = toasts.notify;
  const clinic = createClinicData((message) => {
    setMe(null);
    notify(message, true);
  });
  const data = clinic.data;
  const reload = clinic.reload;
  const loadMe = async () => {
    setBootError("");
    try {
      setMe(await api<Me>("/api/me"));
    } catch (e) {
      // Só sessão ausente leva à página inicial; falha de rede ou servidor é avisada.
      if (e instanceof ApiError && e.status === 401) setMe(null);
      else if (me()) notify((e as Error).message, true);
      else setBootError((e as Error).message);
    }
    setLoading(false);
    if (me()) await reload();
  };
  onMount(loadMe);
  const changeLang = (next: string) => {
    setLang(next as Lang);
  };
  let content: HTMLElement | undefined;
  const go = (next: View) => {
    content?.scrollTo(0, 0);
    setGlobalQuery("");
    setIntent({ patientId: "", appointmentId: "" });
    setFileOf("");
    setView(next);
  };
  // Em lote: a tela nova já nasce enxergando o atalho.
  const jump = (next: View, patientId: string, appointmentId = "") =>
    batch(() => {
      go(next);
      setIntent({ patientId, appointmentId });
    });
  const logout = async () => {
    try {
      await post("/api/auth/logout", {});
    } catch (e) {
      notify((e as Error).message, true);
      return;
    }
    setMe(null);
    clinic.reset();
    go("agenda");
  };
  /** O plano não tem prazo nem trial: a única pendência é o limite de uso, o mesmo que o servidor trava. */
  const planAlert = () => {
    const plan = me()?.plans.find((p) => p.key === me()!.plan);
    if (!plan || !clinic.ready()) return "";
    const full =
      data().professionals.filter((p) => p.active).length >= plan.maxProfessionals ||
      data().patients.length >= plan.maxPatients;
    return full ? tr("Limite atingido", "Limit reached", "Límite alcanzado") : "";
  };
  const menu = (): AccountMenuProps => ({
    lang: lang(),
    name: me()!.name,
    email: me()!.email,
    clinic: me()!.clinicName,
    planAlert: planAlert(),
    changeLang,
    openPlan: () => go("plan"),
    account: () => setAccount(true),
    logout,
  });
  let search: HTMLDivElement | undefined;
  useDismiss(
    () => globalQuery() !== "",
    () => setGlobalQuery(""),
    () => [search],
  );
  const searchResults = () => {
    const q = globalQuery().trim();
    if (q.length < 2) return [];
    return data()
      .patients.filter((patient) => matchesPatient(patient, q))
      .slice(0, 5);
  };
  const showGlobalSearch = () => view() !== "agenda" && view() !== "patients";

  return (
    <div>
      <ToastRegion {...toasts} />
      <Show when={!loading() && !bootError()} fallback={<LoadState error={bootError()} onRetry={loadMe} />}>
        <Show
          when={me()}
          fallback={<Landing lang={lang()} changeLang={changeLang} notify={notify} onAuth={loadMe} />}
        >
          <ClinicContext.Provider value={{ data, reload, notify }}>
            <div class="shell">
              <Rail lang={lang()} view={view()} go={go} menu={menu()} />
              <main class="content" ref={content}>
                <header class="content-head">
                  <div>
                    <h1>{t(lang(), NAV.find((n) => n.view === view())?.key ?? "plan")}</h1>
                    <p>{me()!.clinicName}</p>
                  </div>
                  <Show when={showGlobalSearch()}>
                    <div class="head-search" ref={search}>
                      <input
                        type="search"
                        placeholder={t(lang(), "searchPatient")}
                        aria-label={t(lang(), "globalSearch")}
                        value={globalQuery()}
                        onInput={(e) => setGlobalQuery(e.currentTarget.value)}
                      />
                      <Show when={globalQuery().trim().length >= 2 && !searchResults().length}>
                        <div class="head-search-results">
                          <p class="empty">
                            {tr(
                              "Nenhum paciente encontrado.",
                              "No patients found.",
                              "Ningún paciente encontrado.",
                            )}
                          </p>
                        </div>
                      </Show>
                      <Show when={searchResults().length}>
                        <div class="head-search-results">
                          <For each={searchResults()}>
                            {(patient) => (
                              <button type="button" onClick={() => jump("patients", patient.id)}>
                                <Avatar photo={patient.photo} name={patient.name} />
                                <span>{patient.name}</span>
                              </button>
                            )}
                          </For>
                        </div>
                      </Show>
                    </div>
                  </Show>
                  <AccountMenu {...menu()} />
                </header>
                <Show when={clinic.ready() && clinic.error()}>
                  <LoadState
                    error={`${tr("Dados podem estar desatualizados.", "Data may be out of date.", "Los datos pueden estar desactualizados.")} ${clinic.error()}`}
                    onRetry={reload}
                  />
                </Show>
                <Show when={clinic.ready()} fallback={<LoadState error={clinic.error()} onRetry={reload} />}>
                  <Show when={view() === "agenda"}>
                    <Agenda
                      data={data()}
                      day={clinic.day()}
                      setDay={clinic.changeDay}
                      dayLoading={clinic.dayLoading()}
                      dayError={clinic.dayError()}
                      bookFor={intent().patientId}
                      onAddNote={(patientId, appointmentId) => jump("records", patientId, appointmentId)}
                      onPatientFile={setFileOf}
                    />
                  </Show>
                  <Show when={view() === "patients"}>
                    <Patients
                      initialFile={intent().patientId}
                      onBook={(patientId) => jump("agenda", patientId)}
                      onAddNote={(patientId) => jump("records", patientId)}
                    />
                  </Show>
                  <Show when={view() === "team"}>
                    <Team />
                  </Show>
                  <Show when={view() === "records"}>
                    <Records noteFor={intent().patientId ? intent() : undefined} />
                  </Show>
                  <Show when={view() === "insurances"}>
                    <Insurances />
                  </Show>
                  <Show when={view() === "billing"}>
                    <Billing />
                  </Show>
                  <Show when={view() === "report"}>
                    <Report notify={notify} />
                  </Show>
                  <Show when={view() === "plan"}>
                    <PlanView notify={notify} reloadMe={loadMe} />
                  </Show>
                </Show>
              </main>
              <BottomNav lang={lang()} view={view()} go={go} />
              <Show when={data().patients.find((p) => p.id === fileOf())}>
                {(patient) => <PatientFile patient={patient()} onClose={() => setFileOf("")} />}
              </Show>
              <Show when={account()}>
                <AccountModal
                  name={me()!.name}
                  clinicName={me()!.clinicName}
                  email={me()!.email}
                  notify={notify}
                  onSaved={loadMe}
                  onClose={() => setAccount(false)}
                />
              </Show>
            </div>
          </ClinicContext.Provider>
        </Show>
      </Show>
    </div>
  );
}
