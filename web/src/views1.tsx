import { createSignal, For, Show } from "solid-js";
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
}) {
  const [editing, setEditing] = createSignal<Partial<Appointment> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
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
      props.notify("Consulta salva na minha agenda.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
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
  const hours = ["07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
  const atHour = (profId: string, hour: string) =>
    props.data.appointments.filter((a) => a.professionalId === profId && a.startsAt.slice(11, 13) === hour);
  return (
    <section>
      <div class="toolbar">
        <DateField label="Meu dia" value={props.day} onChange={props.setDay} />
        <button type="button" class="btn ghost" onClick={() => props.setDay(todayLocal())}>
          Hoje
        </button>
        <Info text="Eu travo conflito de horário do mesmo profissional ou da mesma sala. Encaixe é a exceção que você marca de propósito." />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={() => open()}>
          Eu agendo uma consulta
        </button>
      </div>
      <Show
        when={props.data.professionals.length}
        fallback={
          <p class="empty">Cadastre um profissional em Minha equipe e salas para eu montar a agenda.</p>
        }
      >
        <div class="agenda-wrap">
          <table class="agenda">
            <thead>
              <tr>
                <th class="hour-col">Hora</th>
                <For each={props.data.professionals.filter((p) => p.active)}>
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
              <For each={hours}>
                {(hour) => (
                  <tr>
                    <td class="hour-col">{hour}:00</td>
                    <For each={props.data.professionals.filter((p) => p.active)}>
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
                                <small>
                                  {apt.procedureName || "Consulta"} · {apt.roomName} · {apt.insuranceName}
                                  {apt.fitIn ? " · encaixe" : ""}
                                </small>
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
      </Show>
      <Show when={editing()}>
        <Modal
          heading={editing()?.id ? "Minha consulta" : "Eu agendo uma consulta"}
          onClose={() => setEditing(null)}
        >
          <div class="form-grid">
            <Picker
              label="Meu paciente"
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
                { value: "sim", label: "Sim, eu autorizo o encaixe" },
              ]}
            />
            <label class="field wide">
              <span>Observação</span>
              <input value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
            </label>
          </div>
          <div class="modal-actions">
            <Show when={editing()?.id}>
              <button
                type="button"
                class="btn ghost"
                onClick={() =>
                  act(`/api/appointments/${editing()!.id}/remind`, "Lembrete enviado ao paciente.")
                }
              >
                Eu envio o lembrete por e-mail
              </button>
              <button
                type="button"
                class="btn ghost"
                onClick={async () => {
                  try {
                    await post("/api/bills/from-appointment", {
                      appointmentId: editing()!.id,
                    });
                    props.notify("Guia gerada no meu faturamento.");
                    await props.reload();
                  } catch (err) {
                    props.notify((err as Error).message, true);
                  }
                }}
              >
                Eu gero a guia
              </button>
            </Show>
            <span class="spacer" />
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" class="btn primary" onClick={save}>
              Eu salvo
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
