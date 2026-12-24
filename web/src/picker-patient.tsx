import { useClinic } from "./clinic-context";
import { PatientModal } from "./form-patient";
import { tr } from "./lang";
import { available } from "./options";
import { CreatablePicker, type RecordPickerProps } from "./picker-catalog";

export function PatientPicker(props: RecordPickerProps) {
  const clinic = useClinic();
  const list = () =>
    props.includeArchived ? clinic.data().patients : available(clinic.data().patients, props.value);
  return (
    <CreatablePicker
      {...props}
      records={list().map((p) => ({ value: p.id, label: p.name }))}
      createLabel={tr("Novo paciente", "New patient", "Nuevo paciente")}
      emptyHint={tr("Nenhum paciente cadastrado.", "No patients yet.", "Aún no hay pacientes.")}
      form={(form) => <PatientModal {...form} />}
    />
  );
}
