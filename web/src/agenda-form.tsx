import { Show } from "solid-js";
import { post } from "./api";
import type { Data, Notify } from "./types";
import { DateField, Modal, Picker } from "./ui";
import { statusLabel, APPOINTMENT_STATES } from "./status";

/** Horários de 10 em 10 minutos, 07:00–19:30. */
const times = Array.from({ length: 76 }, (_, i) => {
  const mins = 7 * 60 + i * 10;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});
export const defaultEnd = (start: string) => {
  const [h, m] = start.split(":").map(Number);
  const mins = Math.min(h * 60 + m + 30, 19 * 60 + 30);
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
};

export function AppointmentForm(props: {
  data: Data;
  form: Record<string, string>;
  set: (key: string) => (value: string) => void;
  appointmentId?: string;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  notify: Notify;
  reload: () => Promise<void>;
  onRemind: () => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const f = () => props.form;
  const makeBill = async () => {
    props.setMenuOpen(false);
    try {
      await post("/api/bills/from-appointment", { appointmentId: props.appointmentId });
      props.notify("Guia gerada no faturamento.");
      await props.reload();
    } catch (err) {
      props.notify((err as Error).message, true);
    }
  };
  return (
    <Modal heading={props.appointmentId ? "Consulta" : "Agendar consulta"} onClose={props.onClose}>
      <div class="form-grid">
        <Picker
          label="Paciente"
          value={f().patientId}
          onChange={props.set("patientId")}
          options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
        />
        <Picker
          label="Profissional"
          value={f().professionalId}
          onChange={props.set("professionalId")}
          options={props.data.professionals.map((p) => ({
            value: p.id,
            label: `${p.name} · ${p.specialty}`,
          }))}
        />
        <Picker
          label="Sala"
          value={f().roomId}
          onChange={props.set("roomId")}
          options={props.data.rooms.map((r) => ({ value: r.id, label: r.name }))}
        />
        <Picker
          label="Procedimento"
          value={f().procedureId}
          onChange={props.set("procedureId")}
          options={[
            { value: "", label: "Sem procedimento" },
            ...props.data.procedures.map((p) => ({ value: p.id, label: `${p.code} ${p.name}` })),
          ]}
        />
        <Picker
          label="Convênio"
          value={f().insuranceId}
          onChange={props.set("insuranceId")}
          options={[
            { value: "", label: "Particular" },
            ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
          ]}
        />
        <DateField label="Dia" value={f().day} onChange={props.set("day")} />
        <Picker
          label="Início"
          value={f().start}
          onChange={props.set("start")}
          options={times.map((time) => ({ value: time, label: time }))}
        />
        <Picker
          label="Fim"
          value={f().end}
          onChange={props.set("end")}
          options={times.map((time) => ({ value: time, label: time }))}
        />
        <Picker
          label="Status"
          value={f().status}
          onChange={props.set("status")}
          options={APPOINTMENT_STATES.map((s) => ({ value: s, label: statusLabel[s] }))}
        />
        <Picker
          label="É encaixe?"
          value={f().fitIn}
          onChange={props.set("fitIn")}
          options={[
            { value: "nao", label: "Não, horário normal" },
            { value: "sim", label: "Sim, autorizar encaixe" },
          ]}
        />
        <label class="field wide">
          <span>Observação</span>
          <input value={f().notes} onInput={(e) => props.set("notes")(e.currentTarget.value)} />
        </label>
      </div>
      <div class="modal-actions">
        <Show when={props.appointmentId}>
          <span class="menu-wrap">
            <button
              type="button"
              class="btn ghost"
              aria-haspopup="menu"
              aria-expanded={props.menuOpen}
              aria-label="Ações da consulta"
              onClick={() => props.setMenuOpen(!props.menuOpen)}
            >
              Mais ações
            </button>
            <Show when={props.menuOpen}>
              <span class="menu-pop" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    props.setMenuOpen(false);
                    props.onRemind();
                  }}
                >
                  Enviar lembrete por e-mail
                </button>
                <button type="button" role="menuitem" onClick={makeBill}>
                  Gerar guia
                </button>
              </span>
            </Show>
          </span>
        </Show>
        <span class="spacer" />
        <button type="button" class="btn ghost" onClick={props.onClose}>
          Cancelar
        </button>
        <button type="button" class="btn primary" onClick={props.onSave}>
          Salvar
        </button>
      </div>
    </Modal>
  );
}
