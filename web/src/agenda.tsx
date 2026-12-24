import { createEffect, createSignal, For, onMount, Show } from "solid-js";
import CalendarPlus from "lucide-solid/icons/calendar-plus";
import ChevronLeft from "lucide-solid/icons/chevron-left";
import ChevronRight from "lucide-solid/icons/chevron-right";
import { post, put, todayLocal } from "./api";
import { locale, tr } from "./lang";
import type { Appointment, Data, Notify } from "./types";
import { DateField, Info, useBusy } from "./ui";
import { available, insuranceOfPatient } from "./options";
import { DayGrid, DayList, type GridColumn, type SlotClick } from "./agenda-grid";
import { AppointmentForm, defaultEnd } from "./agenda-form";
import { dayRange, shiftEnd, toMinutes } from "./agenda-layout";
import { LoadState, loadingText } from "./load-state";
import { APPOINTMENT_STATES, StatusIcon, statusLabel } from "./status";

const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Os sete dias (segunda a domingo) da semana que contém `day`. */
const weekOf = (day: string) => {
  const base = new Date(`${day}T12:00:00`);
  const monday = new Date(base);
  monday.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { iso: isoOf(d), date: d };
  });
};
const shiftDays = (day: string, delta: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return isoOf(d);
};

export function Agenda(props: {
  data: Data;
  day: string;
  setDay: (d: string) => void;
  dayLoading: boolean;
  dayError: string;
  reload: () => Promise<void>;
  notify: Notify;
  onOpenAppointment?: () => void;
  openSignal?: number;
  /** Paciente vindo da ficha: a agenda já abre a consulta nova para ele. */
  bookFor?: string;
  onAddNote: (patientId: string, appointmentId: string) => void;
  onPatientFile: (patientId: string) => void;
}) {
  const [editing, setEditing] = createSignal<Partial<Appointment> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [query, setQuery] = createSignal("");
  const [profFilter, setProfFilter] = createSignal("all");
  const [groupBy, setGroupBy] = createSignal<"professional" | "room">("professional");
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [tried, setTried] = createSignal(false);

  const open = (apt?: Appointment, prefill: Record<string, string> = {}) => {
    const start = prefill.start ?? (apt ? apt.startsAt.slice(11) : "08:00");
    const patientId = apt?.patientId ?? prefill.patientId ?? available(props.data.patients)[0]?.id ?? "";
    setForm({
      patientId,
      professionalId:
        prefill.professionalId ??
        apt?.professionalId ??
        props.data.professionals.find((p) => p.active)?.id ??
        "",
      roomId: prefill.roomId ?? apt?.roomId ?? available(props.data.rooms)[0]?.id ?? "",
      procedureId: apt?.procedureId ?? available(props.data.procedures)[0]?.id ?? "",
      insuranceId: apt ? apt.insuranceId : insuranceOfPatient(props.data, patientId),
      day: apt ? apt.startsAt.slice(0, 10) : props.day,
      start,
      end: apt ? apt.endsAt.slice(11) : defaultEnd(start),
      status: apt?.status ?? "agendado",
      fitIn: apt?.fitIn ? "sim" : "nao",
      notes: apt?.notes ?? "",
    });
    setTried(false);
    setMenuOpen(false);
    setEditing(apt ?? {});
    if (apt) props.onOpenAppointment?.();
  };
  const openSlot = (slot: SlotClick) =>
    open(undefined, {
      start: slot.start,
      [groupBy() === "professional" ? "professionalId" : "roomId"]: slot.column.id,
    });
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    const f = form();
    const payload = {
      patientId: f.patientId,
      professionalId: f.professionalId,
      roomId: f.roomId,
      procedureId: f.procedureId,
      insuranceId: f.insuranceId,
      startsAt: `${f.day}T${f.start}`,
      endsAt: `${f.day}T${f.end}`,
      status: f.status,
      fitIn: f.fitIn === "sim",
      notes: f.notes,
    };
    try {
      const current = editing();
      if (current?.id) await put(`/api/appointments/${current.id}`, payload);
      else await post("/api/appointments", payload);
      setEditing(null);
      props.notify(
        tr("Consulta salva na agenda.", "Visit saved to the schedule.", "Consulta guardada en la agenda."),
        false,
        {
          label: tr("Agendar outra consulta", "Book another visit", "Agendar otra consulta"),
          run: () => open(),
        },
      );
      await props.reload();
    } catch (e) {
      setTried(true);
      props.notify((e as Error).message, true);
    }
  });
  const [, guardRemind] = useBusy();
  const remind = guardRemind(async () => {
    try {
      await post(`/api/appointments/${editing()!.id}/remind`, {});
      props.notify(
        tr(
          "Lembrete enviado ao paciente.",
          "Reminder sent to the patient.",
          "Recordatorio enviado al paciente.",
        ),
      );
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  let seenOpenSignal = props.openSignal ?? 0;
  createEffect(() => {
    const signal = props.openSignal ?? 0;
    if (signal > seenOpenSignal) open();
    seenOpenSignal = signal;
  });
  const set = (key: string) => (value: string) => {
    const current = form();
    // Mudar o início leva o fim junto, mantendo a duração; mudar o fim não mexe no início.
    const next = { ...current, [key]: value };
    if (key === "start") next.end = shiftEnd(current.start, current.end, value);
    // Trocar o paciente traz o convênio do cadastro dele; a escolha continua editável.
    if (key === "patientId") next.insuranceId = insuranceOfPatient(props.data, value);
    setForm(next);
  };
  const clearFilters = () => {
    setQuery("");
    setProfFilter("all");
  };

  onMount(() => {
    if (props.bookFor) open(undefined, { patientId: props.bookFor });
  });
  // Quem saiu ou foi arquivado ainda aparece nos dias em que tem consulta, para nada sumir da grade.
  const activeProfs = () =>
    props.data.professionals.filter(
      (p) => p.active || props.data.appointments.some((a) => a.professionalId === p.id),
    );
  const shownRooms = () =>
    props.data.rooms.filter((r) => !r.archivedAt || props.data.appointments.some((a) => a.roomId === r.id));
  const filtered = () =>
    props.data.appointments
      .filter(
        (a) =>
          (profFilter() === "all" || a.professionalId === profFilter()) &&
          a.patientName.toLowerCase().includes(query().trim().toLowerCase()),
      )
      .slice()
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const columns = (): GridColumn[] =>
    groupBy() === "professional"
      ? activeProfs()
          .filter((p) => profFilter() === "all" || p.id === profFilter())
          .map((p) => ({
            id: p.id,
            title: p.name,
            subtitle: p.specialty,
            photo: p.photo,
            match: (a) => a.professionalId === p.id,
          }))
      : shownRooms().map((r) => ({
          id: r.id,
          title: r.name,
          subtitle: r.kind,
          match: (a) => a.roomId === r.id,
        }));
  const range = () =>
    dayRange(
      filtered().map((a) => ({
        id: a.id,
        start: toMinutes(a.startsAt.slice(11)),
        end: toMinutes(a.endsAt.slice(11)),
      })),
    );
  const countOf = (status: string) => filtered().filter((a) => a.status === status).length;
  const fitIns = () => filtered().filter((a) => a.fitIn).length;
  const monthLabel = () => {
    const label = new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric" })
      .format(new Date(`${props.day}T12:00:00`))
      .replace(" de ", " ");
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  const weekday = (d: Date) =>
    new Intl.DateTimeFormat(locale(), { weekday: "short" }).format(d).replace(".", "");

  return (
    <section class="agenda-page">
      <div class="agenda-top">
        <div class="week" role="group" aria-label={monthLabel()}>
          <button
            type="button"
            class="week-step"
            aria-label={tr("Semana anterior", "Previous week", "Semana anterior")}
            onClick={() => props.setDay(shiftDays(props.day, -7))}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <For each={weekOf(props.day)}>
            {(d) => (
              <button
                type="button"
                class={`week-day${d.iso === props.day ? " selected" : ""}${d.iso === todayLocal() ? " today" : ""}`}
                aria-pressed={d.iso === props.day}
                aria-label={d.iso}
                onClick={() => props.setDay(d.iso)}
              >
                <small>{weekday(d.date)}</small>
                <span class="num">{d.date.getDate()}</span>
              </button>
            )}
          </For>
          <button
            type="button"
            class="week-step"
            aria-label={tr("Próxima semana", "Next week", "Semana siguiente")}
            onClick={() => props.setDay(shiftDays(props.day, 7))}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <span class="week-month">{monthLabel()}</span>
        </div>
        <div class="agenda-actions">
          <span class="agenda-jump">
            <DateField
              label={tr("Ir para o dia", "Go to day", "Ir al día")}
              value={props.day}
              onChange={props.setDay}
            />
          </span>
          <button type="button" class="btn ghost" onClick={() => props.setDay(todayLocal())}>
            {tr("Hoje", "Today", "Hoy")}
          </button>
          <button type="button" class="btn primary agenda-cta" onClick={() => open()}>
            <CalendarPlus size={16} aria-hidden="true" />
            {tr("Agendar consulta", "Book visit", "Agendar consulta")}
          </button>
        </div>
      </div>
      <div class="clean-toolbar">
        <input
          type="search"
          class="search"
          placeholder={tr("Buscar paciente", "Search patient", "Buscar paciente")}
          aria-label={tr("Buscar paciente", "Search patient", "Buscar paciente")}
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <div class="segmented" role="group" aria-label={tr("Agrupar por", "Group by", "Agrupar por")}>
          <button
            type="button"
            aria-pressed={groupBy() === "professional"}
            onClick={() => setGroupBy("professional")}
          >
            {tr("Profissionais", "Professionals", "Profesionales")}
          </button>
          <button type="button" aria-pressed={groupBy() === "room"} onClick={() => setGroupBy("room")}>
            {tr("Salas", "Rooms", "Salas")}
          </button>
        </div>
        <button
          type="button"
          class={`chip-filter${profFilter() === "all" ? " active" : ""}`}
          aria-pressed={profFilter() === "all"}
          onClick={() => setProfFilter("all")}
        >
          {tr("Todos", "All", "Todos")}
          {props.dayLoading || props.dayError ? "" : ` · ${props.data.appointments.length}`}
        </button>
        <For each={activeProfs()}>
          {(prof) => (
            <button
              type="button"
              class={`chip-filter${profFilter() === prof.id ? " active" : ""}`}
              aria-pressed={profFilter() === prof.id}
              onClick={() => setProfFilter(prof.id)}
            >
              {prof.name}
            </button>
          )}
        </For>
        <Info
          text={tr(
            "Conflito de horário do mesmo profissional ou da mesma sala é travado. Encaixe é a exceção marcada de propósito.",
            "A time clash for the same professional or room is blocked. A fit-in is the exception, marked on purpose.",
            "El choque de horario del mismo profesional o sala se bloquea. El encaje es la excepción marcada a propósito.",
          )}
        />
      </div>
      <Show
        when={!props.dayLoading && !props.dayError}
        fallback={
          <LoadState
            label={`${loadingText()}`}
            error={props.dayError}
            onRetry={() => props.setDay(props.day)}
          />
        }
      >
        <Show
          when={props.data.professionals.length}
          fallback={
            <p class="empty">
              {tr(
                "Cadastre um profissional em Equipe e salas para montar a agenda.",
                "Add a professional under Team and rooms to build the schedule.",
                "Registre un profesional en Equipo y salas para armar la agenda.",
              )}
            </p>
          }
        >
          <ul class="legend" aria-label={tr("Estados do dia", "Day status", "Estados del día")}>
            <For each={APPOINTMENT_STATES}>
              {(status) => (
                <li class={`state-${status}${countOf(status) === 0 ? " zero" : ""}`}>
                  <StatusIcon status={status} />
                  <span>{statusLabel[status]}</span>
                  <strong class="num">{countOf(status)}</strong>
                </li>
              )}
            </For>
            <li class={`state-fitin${fitIns() === 0 ? " zero" : ""}`}>
              <span class="legend-fitin" aria-hidden="true" />
              <span>{tr("Encaixe", "Fit-in", "Encaje")}</span>
              <strong class="num">{fitIns()}</strong>
            </li>
          </ul>
          <Show when={filtered().length === 0 && props.data.appointments.length > 0}>
            <div class="empty empty-day">
              <p>
                {tr(
                  "Nenhuma consulta com essa busca ou filtro.",
                  "No visits match this search or filter.",
                  "Ninguna consulta con esa búsqueda o filtro.",
                )}
              </p>
              <button type="button" class="btn outline" onClick={clearFilters}>
                {tr("Limpar filtros", "Clear filters", "Limpiar filtros")}
              </button>
            </div>
          </Show>
          <Show when={props.data.appointments.length === 0}>
            <div class="empty empty-day">
              <p>
                {tr("Nenhuma consulta neste dia.", "No visits on this day.", "Ninguna consulta este día.")}
              </p>
              <button type="button" class="btn primary" onClick={() => open()}>
                {tr("Agendar consulta", "Book visit", "Agendar consulta")}
              </button>
            </div>
          </Show>
          <div class="agenda-desktop">
            <DayGrid
              columns={columns()}
              appointments={filtered()}
              from={range().from}
              to={range().to}
              isToday={props.day === todayLocal()}
              onOpen={(apt) => open(apt)}
              onSlot={openSlot}
            />
          </div>
          <div class="agenda-list">
            <DayList appointments={filtered()} onOpen={(apt) => open(apt)} />
          </div>
        </Show>
      </Show>
      <Show when={editing()}>
        <AppointmentForm
          data={props.data}
          form={form()}
          set={set}
          appointmentId={editing()?.id}
          menuOpen={menuOpen()}
          setMenuOpen={setMenuOpen}
          notify={props.notify}
          reload={props.reload}
          onRemind={remind}
          onClose={() => setEditing(null)}
          onSave={save}
          saving={saving()}
          showErrors={tried()}
          reminderSentAt={props.data.appointments.find((a) => a.id === editing()?.id)?.reminderSentAt}
          onAddNote={() => props.onAddNote(editing()!.patientId!, editing()!.id!)}
          onPatientFile={() => props.onPatientFile(editing()!.patientId!)}
        />
      </Show>
    </section>
  );
}
