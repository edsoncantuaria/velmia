import { createEffect, createSignal, For, Show } from "solid-js";
import { post, put, todayLocal } from "./api";
import type { Appointment, Data, Notify } from "./types";
import { Avatar, DateField, Info, Modal, Picker, StatusDot } from "./ui";

export const statusLabel: Record<string, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  atendido: "Atendido",
  faltou: "Faltou",
  cancelado: "Cancelado",
  aberta: "Aberta",
  vencida: "Vencida",
  recebida: "Recebida",
  glosada: "Glosada",
  glosa_parcial: "Glosa parcial",
};
const times = Array.from({ length: 25 }, (_, i) => {
  const mins = 7 * 60 + i * 30;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});

export function Agenda(props: {
  data: Data;
  day: string;
  setDay: (d: string) => void;
  reload: () => Promise<void>;
  notify: Notify;
  onOpenAppointment?: () => void;
  openSignal?: number;
}) {
  const [editing, setEditing] = createSignal<Partial<Appointment> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [query, setQuery] = createSignal("");
  const [profFilter, setProfFilter] = createSignal("all");
  const [menuOpen, setMenuOpen] = createSignal(false);
  const open = (apt?: Appointment) => {
    setForm({
      patientId: apt?.patientId ?? props.data.patients[0]?.id ?? "",
      professionalId: apt?.professionalId ?? props.data.professionals[0]?.id ?? "",
      roomId: apt?.roomId ?? props.data.rooms[0]?.id ?? "",
      procedureId: apt?.procedureId ?? props.data.procedures[0]?.id ?? "",
      insuranceId: apt?.insuranceId ?? "",
      day: apt ? apt.startsAt.slice(0, 10) : props.day,
      start: apt ? apt.startsAt.slice(11) : "08:00",
      end: apt ? apt.endsAt.slice(11) : "08:40",
      status: apt?.status ?? "agendado",
      fitIn: apt?.fitIn ? "sim" : "nao",
      notes: apt?.notes ?? "",
    });
    setEditing(apt ?? {});
    if (apt) props.onOpenAppointment?.();
  };
  const save = async () => {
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
      props.notify("Consulta salva na agenda.", false, {
        label: "Agendar outra consulta",
        run: () => open(),
      });
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  let seenOpenSignal = props.openSignal ?? 0;
  createEffect(() => {
    const signal = props.openSignal ?? 0;
    if (signal > seenOpenSignal) open();
    seenOpenSignal = signal;
  });
  const act = async (path: string, message: string) => {
    try {
      await post(path, {});
      props.notify(message);
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const activeProfs = () => props.data.professionals.filter((p) => p.active);
  const visibleProfs = () => activeProfs().filter((p) => profFilter() === "all" || p.id === profFilter());
  const filtered = () =>
    props.data.appointments
      .filter(
        (a) =>
          (profFilter() === "all" || a.professionalId === profFilter()) &&
          a.patientName.toLowerCase().includes(query().trim().toLowerCase()),
      )
      .slice()
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const hours = () => [...new Set(filtered().map((a) => a.startsAt.slice(11, 13)))].sort();
  const atHour = (profId: string, hour: string) =>
    filtered().filter((a) => a.professionalId === profId && a.startsAt.slice(11, 13) === hour);
  const isToday = () => props.day === todayLocal();
  const nowHour = () => String(new Date().getHours()).padStart(2, "0");
  const nowLabel = () =>
    `agora ${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;
  return (
    <section>
      <div class="toolbar">
        <DateField label="Dia" value={props.day} onChange={props.setDay} />
        <button type="button" class="btn ghost" onClick={() => props.setDay(todayLocal())}>
          Hoje
        </button>
        <Info text="Conflito de horário do mesmo profissional ou da mesma sala é travado. Encaixe é a exceção marcada de propósito." />
        <span class="spacer" />
        <button type="button" class="btn primary agenda-cta" onClick={() => open()}>
          Agendar consulta
        </button>
      </div>
      <div class="clean-toolbar">
        <input
          type="search"
          class="search"
          placeholder="Buscar paciente"
          aria-label="Buscar paciente"
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button
          type="button"
          class={`chip-filter${profFilter() === "all" ? " active" : ""}`}
          aria-pressed={profFilter() === "all"}
          onClick={() => setProfFilter("all")}
        >
          Todos · {props.data.appointments.length}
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
        <Show when={isToday()}>
          <span class="now-chip">{nowLabel()}</span>
        </Show>
      </div>
      <Show
        when={props.data.professionals.length}
        fallback={<p class="empty">Cadastre um profissional em Equipe e salas para montar a agenda.</p>}
      >
        <div class="agenda-wrap">
          <table class="agenda">
            <thead>
              <tr>
                <th class="hour-col">Hora</th>
                <For each={visibleProfs()}>
                  {(prof) => (
                    <th>
                      <span class="person">
                        <Avatar photo={prof.photo} name={prof.name} />
                        <span>
                          {prof.name}
                          <small>{prof.specialty}</small>
                        </span>
                      </span>
                    </th>
                  )}
                </For>
              </tr>
            </thead>
            <tbody>
              <For each={hours()}>
                {(hour) => (
                  <tr>
                    <td class={`hour-col${isToday() && hour === nowHour() ? " now" : ""}`}>
                      {hour}:00
                      <Show when={isToday() && hour === nowHour()}>
                        <small class="now-label">agora</small>
                      </Show>
                    </td>
                    <For each={visibleProfs()}>
                      {(prof) => (
                        <td>
                          <For each={atHour(prof.id, hour)}>
                            {(apt) => (
                              <button type="button" class="apt" onClick={() => open(apt)}>
                                <strong>
                                  {apt.startsAt.slice(11)}–{apt.endsAt.slice(11)}
                                </strong>
                                <span class="person">
                                  <Avatar photo={apt.patientPhoto} name={apt.patientName} />
                                  {apt.patientName}
                                </span>
                                <StatusDot status={apt.status} label={statusLabel[apt.status]} />
                              </button>
                            )}
                          </For>
                        </td>
                      )}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <Show when={filtered().length === 0}>
          <div class="empty">
            <p>Nenhuma consulta neste dia.</p>
            <button type="button" class="btn primary" onClick={() => open()}>
              Agendar consulta
            </button>
          </div>
        </Show>
        <div class="agenda-list">
          <For each={filtered()}>
            {(apt) => (
              <button type="button" class="apt" onClick={() => open(apt)}>
                <strong>
                  {apt.startsAt.slice(11)}–{apt.endsAt.slice(11)}
                </strong>
                <span class="person">
                  <Avatar photo={apt.patientPhoto} name={apt.patientName} />
                  {apt.patientName}
                </span>
                <StatusDot status={apt.status} label={statusLabel[apt.status]} />
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={editing()}>
        <Modal heading={editing()?.id ? "Consulta" : "Agendar consulta"} onClose={() => setEditing(null)}>
          <div class="form-grid">
            <Picker
              label="Paciente"
              value={form().patientId}
              onChange={set("patientId")}
              options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Picker
              label="Profissional"
              value={form().professionalId}
              onChange={set("professionalId")}
              options={props.data.professionals.map((p) => ({
                value: p.id,
                label: `${p.name} · ${p.specialty}`,
              }))}
            />
            <Picker
              label="Sala"
              value={form().roomId}
              onChange={set("roomId")}
              options={props.data.rooms.map((r) => ({ value: r.id, label: r.name }))}
            />
            <Picker
              label="Procedimento"
              value={form().procedureId}
              onChange={set("procedureId")}
              options={[
                { value: "", label: "Sem procedimento" },
                ...props.data.procedures.map((p) => ({
                  value: p.id,
                  label: `${p.code} ${p.name}`,
                })),
              ]}
            />
            <Picker
              label="Convênio"
              value={form().insuranceId}
              onChange={set("insuranceId")}
              options={[
                { value: "", label: "Particular" },
                ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
              ]}
            />
            <DateField label="Dia" value={form().day} onChange={set("day")} />
            <Picker
              label="Início"
              value={form().start}
              onChange={set("start")}
              options={times.map((time) => ({ value: time, label: time }))}
            />
            <Picker
              label="Fim"
              value={form().end}
              onChange={set("end")}
              options={times.map((time) => ({ value: time, label: time }))}
            />
            <Picker
              label="Status"
              value={form().status}
              onChange={set("status")}
              options={Object.keys(statusLabel)
                .slice(0, 5)
                .map((s) => ({ value: s, label: statusLabel[s] }))}
            />
            <Picker
              label="É encaixe?"
              value={form().fitIn}
              onChange={set("fitIn")}
              options={[
                { value: "nao", label: "Não, horário normal" },
                { value: "sim", label: "Sim, autorizar encaixe" },
              ]}
            />
            <label class="field wide">
              <span>Observação</span>
              <input value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
            </label>
          </div>
          <div class="modal-actions">
            <Show when={editing()?.id}>
              <span class="menu-wrap">
                <button
                  type="button"
                  class="btn ghost"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen()}
                  aria-label="Ações da consulta"
                  onClick={() => setMenuOpen(!menuOpen())}
                >
                  …
                </button>
                <Show when={menuOpen()}>
                  <span class="menu-pop" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void act(
                          `/api/appointments/${editing()!.id}/remind`,
                          "Lembrete enviado ao paciente.",
                        );
                      }}
                    >
                      Enviar lembrete por e-mail
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setMenuOpen(false);
                        try {
                          await post("/api/bills/from-appointment", {
                            appointmentId: editing()!.id,
                          });
                          props.notify("Guia gerada no faturamento.");
                          await props.reload();
                        } catch (err) {
                          props.notify((err as Error).message, true);
                        }
                      }}
                    >
                      Gerar guia
                    </button>
                  </span>
                </Show>
              </span>
            </Show>
            <span class="spacer" />
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" class="btn primary" onClick={save}>
              Salvar
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
