import { Show } from "solid-js";
import { post } from "./api";
import { tr } from "./lang";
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
  saving: boolean;
  showErrors: boolean;
}) {
  const f = () => props.form;
  const missing = (key: string) =>
    props.showErrors && !f()[key]
      ? tr("Escolha uma opção.", "Choose an option.", "Elija una opción.")
      : undefined;
  const makeBill = async () => {
    props.setMenuOpen(false);
    try {
      await post("/api/bills/from-appointment", { appointmentId: props.appointmentId });
      props.notify(
        tr("Guia gerada no faturamento.", "Claim created in billing.", "Guía generada en facturación."),
      );
      await props.reload();
    } catch (err) {
      props.notify((err as Error).message, true);
    }
  };
  return (
    <Modal
      heading={
        props.appointmentId
          ? tr("Consulta", "Visit", "Consulta")
          : tr("Agendar consulta", "Book visit", "Agendar consulta")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <Picker
          label={tr("Paciente", "Patient", "Paciente")}
          value={f().patientId}
          onChange={props.set("patientId")}
          error={missing("patientId")}
          options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
        />
        <Picker
          label={tr("Profissional", "Professional", "Profesional")}
          value={f().professionalId}
          onChange={props.set("professionalId")}
          error={missing("professionalId")}
          options={props.data.professionals.map((p) => ({
            value: p.id,
            label: `${p.name} · ${p.specialty}`,
          }))}
        />
        <Picker
          label={tr("Sala", "Room", "Sala")}
          value={f().roomId}
          onChange={props.set("roomId")}
          error={missing("roomId")}
          options={props.data.rooms.map((r) => ({ value: r.id, label: r.name }))}
        />
        <Picker
          label={tr("Procedimento", "Procedure", "Procedimiento")}
          value={f().procedureId}
          onChange={props.set("procedureId")}
          options={[
            { value: "", label: tr("Sem procedimento", "No procedure", "Sin procedimiento") },
            ...props.data.procedures.map((p) => ({ value: p.id, label: `${p.code} ${p.name}` })),
          ]}
        />
        <Picker
          label={tr("Convênio", "Insurer", "Convenio")}
          value={f().insuranceId}
          onChange={props.set("insuranceId")}
          options={[
            { value: "", label: tr("Particular", "Self-pay", "Particular") },
            ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
          ]}
        />
        <DateField label={tr("Dia", "Day", "Día")} value={f().day} onChange={props.set("day")} />
        <Picker
          label={tr("Início", "Start", "Inicio")}
          value={f().start}
          onChange={props.set("start")}
          options={times.map((time) => ({ value: time, label: time }))}
        />
        <Picker
          label={tr("Fim", "End", "Fin")}
          value={f().end}
          onChange={props.set("end")}
          options={times.map((time) => ({ value: time, label: time }))}
        />
        <Picker
          label={tr("Status", "Status", "Estado")}
          value={f().status}
          onChange={props.set("status")}
          options={APPOINTMENT_STATES.map((s) => ({ value: s, label: statusLabel[s] }))}
        />
        <Picker
          label={tr("É encaixe?", "Fit-in?", "¿Es encaje?")}
          value={f().fitIn}
          onChange={props.set("fitIn")}
          options={[
            { value: "nao", label: tr("Não, horário normal", "No, regular slot", "No, horario normal") },
            {
              value: "sim",
              label: tr("Sim, autorizar encaixe", "Yes, allow fit-in", "Sí, autorizar encaje"),
            },
          ]}
        />
        <label class="field wide">
          <span>{tr("Observação", "Note", "Observación")}</span>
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
              aria-label={tr("Ações da consulta", "Visit actions", "Acciones de la consulta")}
              onClick={() => props.setMenuOpen(!props.menuOpen)}
            >
              {tr("Mais ações", "More actions", "Más acciones")}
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
                  {tr("Enviar lembrete por e-mail", "Send email reminder", "Enviar recordatorio por correo")}
                </button>
                <button type="button" role="menuitem" onClick={makeBill}>
                  {tr("Gerar guia", "Create claim", "Generar guía")}
                </button>
              </span>
            </Show>
          </span>
        </Show>
        <span class="spacer" />
        <button type="button" class="btn ghost" onClick={props.onClose}>
          {tr("Cancelar", "Cancel", "Cancelar")}
        </button>
        <button type="button" class="btn primary" disabled={props.saving} onClick={props.onSave}>
          {tr("Salvar", "Save", "Guardar")}
        </button>
      </div>
    </Modal>
  );
}
