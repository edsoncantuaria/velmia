import { createEffect, createSignal, Show } from "solid-js";
import { brl, del, fmtDay, post } from "./api";
import { tr } from "./lang";
import type { Data, Notify } from "./types";
import { ConfirmModal, DateField, Modal, Picker, useBusy } from "./ui";
import { ProcedureModal } from "./form-catalog";
import { PriceModal } from "./form-price";
import { expectedPrice } from "./options";
import { InsurancePicker, ProcedurePicker, ProfessionalPicker, RoomPicker } from "./picker-catalog";
import { PatientPicker } from "./picker-patient";
import { Disclosure } from "./disclosure";
import { useDismiss } from "./layers";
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
  reminderSentAt?: string;
  onAddNote?: () => void;
  onPatientFile?: () => void;
}) {
  const f = () => props.form;
  const missing = (key: string) =>
    props.showErrors && !f()[key]
      ? tr("Escolha uma opção.", "Choose an option.", "Elija una opción.")
      : undefined;
  // Ao editar, o status é a mudança mais comum; na consulta nova ele já vem certo e fica recolhido.
  const [more, setMore] = createSignal(Boolean(props.appointmentId));
  createEffect(() => {
    if (props.showErrors) setMore(true);
  });
  let menu: HTMLSpanElement | undefined;
  useDismiss(
    () => props.menuOpen,
    () => props.setMenuOpen(false),
    () => [menu],
  );
  const [confirmDelete, setConfirmDelete] = createSignal(false);
  const [pricing, setPricing] = createSignal(false);
  const claim = () =>
    props.appointmentId
      ? props.data.bills.find((b) => b.appointmentId === props.appointmentId && b.status !== "cancelada")
      : undefined;
  const price = () => expectedPrice(props.data, f().insuranceId, f().procedureId);
  const priceSource = () =>
    price().fromTable
      ? `${tr("tabela", "price list", "tabla")} ${props.data.insurances.find((i) => i.id === f().insuranceId)?.name}`
      : tr("valor particular", "self-pay price", "valor particular");
  const remove = async () => {
    try {
      await del(`/api/appointments/${props.appointmentId}`);
      setConfirmDelete(false);
      props.notify(tr("Consulta excluída.", "Visit deleted.", "Consulta eliminada."));
      props.onClose();
      await props.reload();
    } catch (err) {
      setConfirmDelete(false);
      props.notify((err as Error).message, true);
    }
  };
  const [, guard] = useBusy();
  const makeBill = guard(async () => {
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
  });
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
        <PatientPicker
          label={tr("Paciente", "Patient", "Paciente")}
          value={f().patientId}
          onChange={props.set("patientId")}
          error={missing("patientId")}
        />
        <ProfessionalPicker
          label={tr("Profissional", "Professional", "Profesional")}
          value={f().professionalId}
          onChange={props.set("professionalId")}
          error={missing("professionalId")}
        />
        <RoomPicker
          label={tr("Sala", "Room", "Sala")}
          value={f().roomId}
          onChange={props.set("roomId")}
          error={missing("roomId")}
        />
        <ProcedurePicker
          label={tr("Procedimento", "Procedure", "Procedimiento")}
          value={f().procedureId}
          onChange={props.set("procedureId")}
          extra={[{ value: "", label: tr("Sem procedimento", "No procedure", "Sin procedimiento") }]}
        />
        <InsurancePicker
          label={tr("Convênio", "Insurer", "Convenio")}
          value={f().insuranceId}
          onChange={props.set("insuranceId")}
          extra={[{ value: "", label: tr("Particular", "Self-pay", "Particular") }]}
        />
        <DateField label={tr("Dia", "Day", "Día")} value={f().day} onChange={props.set("day")} />
        <Picker
          label={tr("Início", "Start", "Inicio")}
          value={f().start}
          onChange={props.set("start")}
          options={times.slice(0, -1).map((time) => ({ value: time, label: time }))}
        />
        <Picker
          label={tr("Fim", "End", "Fin")}
          value={f().end}
          onChange={props.set("end")}
          options={times.filter((time) => time > f().start).map((time) => ({ value: time, label: time }))}
        />
      </div>
      <ul class="form-notes">
        <Show when={claim()}>
          {(bill) => (
            <li>
              {tr("Guia gerada", "Claim created", "Guía generada")}: <strong>{bill().guideNumber}</strong> ·{" "}
              {brl(bill().amountCents)}
            </li>
          )}
        </Show>
        <Show when={!claim() && f().procedureId}>
          <li>
            {price().cents > 0
              ? `${tr("Valor previsto da guia", "Expected claim amount", "Valor previsto de la guía")}: ${brl(price().cents)} (${priceSource()})`
              : tr(
                  "Procedimento sem preço cadastrado: a guia não poderá ser gerada.",
                  "This procedure has no price: a claim cannot be created.",
                  "Procedimiento sin precio: no se podrá generar la guía.",
                )}{" "}
            <Show when={!price().fromTable && (f().insuranceId || price().cents <= 0)}>
              <button type="button" class="link" onClick={() => setPricing(true)}>
                {f().insuranceId
                  ? tr("Definir preço do convênio", "Set insurer price", "Definir precio del convenio")
                  : tr("Definir valor particular", "Set self-pay price", "Definir valor particular")}
              </button>
            </Show>
          </li>
        </Show>
        <Show when={props.reminderSentAt}>
          <li>
            {tr("Lembrete enviado em", "Reminder sent on", "Recordatorio enviado el")}{" "}
            {fmtDay(props.reminderSentAt!)}
          </li>
        </Show>
      </ul>
      <Disclosure
        title={tr("Status, encaixe e observação", "Status, fit-in and note", "Estado, encaje y observación")}
        summary={[
          statusLabel[f().status],
          f().fitIn === "sim"
            ? tr("encaixe", "fit-in", "encaje")
            : tr("horário normal", "regular slot", "horario normal"),
          f().notes,
        ]
          .filter(Boolean)
          .join(" · ")}
        open={more()}
        onToggle={() => setMore(!more())}
      >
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
      </Disclosure>
      <div class="modal-actions">
        <Show when={props.appointmentId}>
          <span class="menu-wrap" ref={menu}>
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
                <Show when={!claim()}>
                  <button type="button" role="menuitem" onClick={makeBill}>
                    {tr("Gerar guia", "Create claim", "Generar guía")}
                  </button>
                </Show>
                <Show when={props.onAddNote}>
                  <button type="button" role="menuitem" onClick={() => props.onAddNote!()}>
                    {tr("Registrar evolução", "Add note", "Registrar evolución")}
                  </button>
                </Show>
                <Show when={props.onPatientFile}>
                  <button type="button" role="menuitem" onClick={() => props.onPatientFile!()}>
                    {tr("Ficha do paciente", "Patient file", "Ficha del paciente")}
                  </button>
                </Show>
                <button
                  type="button"
                  role="menuitem"
                  class="danger"
                  onClick={() => {
                    props.setMenuOpen(false);
                    setConfirmDelete(true);
                  }}
                >
                  {tr("Excluir consulta", "Delete visit", "Eliminar consulta")}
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
      <Show when={pricing()}>
        <Show
          when={f().insuranceId}
          fallback={
            <ProcedureModal
              procedure={props.data.procedures.find((p) => p.id === f().procedureId)}
              onClose={() => setPricing(false)}
            />
          }
        >
          <PriceModal
            insuranceId={f().insuranceId}
            procedureId={f().procedureId}
            onClose={() => setPricing(false)}
          />
        </Show>
      </Show>
      <Show when={confirmDelete()}>
        <ConfirmModal
          heading={tr("Excluir consulta", "Delete visit", "Eliminar consulta")}
          message={tr(
            "A consulta sai da agenda e do relatório, sem como desfazer. Para registrar uma desistência, use o status Cancelado.",
            "The visit leaves the schedule and the report and cannot be restored. To record a cancellation, use the Canceled status.",
            "La consulta sale de la agenda y del informe, sin poder deshacer. Para registrar una desistencia, use el estado Cancelado.",
          )}
          confirmLabel={tr("Excluir consulta", "Delete visit", "Eliminar consulta")}
          danger
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      </Show>
    </Modal>
  );
}
