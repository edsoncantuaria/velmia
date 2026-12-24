import { createSignal, Show, type JSX } from "solid-js";
import { useClinic } from "./clinic-context";
import { InsuranceModal, ProcedureModal, RoomModal } from "./form-catalog";
import type { FormProps } from "./form-actions";
import { ProfessionalModal } from "./form-professional";
import { tr } from "./lang";
import { available } from "./options";
import { Picker, type Option } from "./ui";

export interface RecordPickerProps {
  label: string;
  value: string;
  onChange: (id: string) => void;
  error?: string;
  /** Opções fixas antes dos cadastros ("Particular", "Todos"). */
  extra?: Option[];
  /** Filtros também listam o que foi arquivado ou desativado. */
  includeArchived?: boolean;
}

/** Seleção de um cadastro: sem item nenhum mostra o CTA, cria por cima e já escolhe o novo. */
export function CreatablePicker(
  props: RecordPickerProps & {
    records: Option[];
    createLabel: string;
    emptyHint: string;
    form: (form: FormProps) => JSX.Element;
  },
) {
  const [creating, setCreating] = createSignal(false);
  return (
    <>
      <Picker
        label={props.label}
        value={props.value}
        onChange={props.onChange}
        error={props.error}
        options={[...(props.extra ?? []), ...props.records]}
        create={{
          label: props.createLabel,
          hint: props.emptyHint,
          missing: props.records.length === 0,
          onCreate: () => setCreating(true),
        }}
      />
      <Show when={creating()}>
        {props.form({ onClose: () => setCreating(false), onSaved: (id) => props.onChange(id) })}
      </Show>
    </>
  );
}

export function InsurancePicker(props: RecordPickerProps) {
  const clinic = useClinic();
  const list = () =>
    props.includeArchived ? clinic.data().insurances : available(clinic.data().insurances, props.value);
  return (
    <CreatablePicker
      {...props}
      records={list().map((i) => ({ value: i.id, label: i.name }))}
      createLabel={tr("Novo convênio", "New insurer", "Nuevo convenio")}
      emptyHint={tr("Nenhum convênio cadastrado.", "No insurers yet.", "Aún no hay convenios.")}
      form={(form) => <InsuranceModal {...form} />}
    />
  );
}

export function ProcedurePicker(props: RecordPickerProps) {
  const clinic = useClinic();
  return (
    <CreatablePicker
      {...props}
      records={available(clinic.data().procedures, props.value).map((p) => ({
        value: p.id,
        label: `${p.code} ${p.name}`.trim(),
      }))}
      createLabel={tr("Novo procedimento", "New procedure", "Nuevo procedimiento")}
      emptyHint={tr("Nenhum procedimento cadastrado.", "No procedures yet.", "Aún no hay procedimientos.")}
      form={(form) => <ProcedureModal {...form} />}
    />
  );
}

export function RoomPicker(props: RecordPickerProps) {
  const clinic = useClinic();
  return (
    <CreatablePicker
      {...props}
      records={available(clinic.data().rooms, props.value).map((r) => ({ value: r.id, label: r.name }))}
      createLabel={tr("Nova sala", "New room", "Nueva sala")}
      emptyHint={tr("Nenhuma sala cadastrada.", "No rooms yet.", "Aún no hay salas.")}
      form={(form) => <RoomModal {...form} />}
    />
  );
}

export function ProfessionalPicker(props: RecordPickerProps) {
  const clinic = useClinic();
  return (
    <CreatablePicker
      {...props}
      records={clinic
        .data()
        .professionals.filter((p) => props.includeArchived || p.active || p.id === props.value)
        .map((p) => ({ value: p.id, label: [p.name, p.specialty].filter(Boolean).join(" · ") }))}
      createLabel={tr("Novo profissional", "New professional", "Nuevo profesional")}
      emptyHint={tr("Nenhum profissional ativo.", "No active professionals.", "Ningún profesional activo.")}
      form={(form) => <ProfessionalModal {...form} />}
    />
  );
}
