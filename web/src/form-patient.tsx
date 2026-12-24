import { createSignal } from "solid-js";
import { post, put } from "./api";
import { useClinic } from "./clinic-context";
import { Disclosure } from "./disclosure";
import { FormActions, useSave, type FormProps } from "./form-actions";
import { tr } from "./lang";
import { CpfField, PhoneField } from "./masked-input";
import { showCpf, showPhone } from "./masks";
import { InsurancePicker } from "./picker-catalog";
import type { Patient } from "./types";
import { DateField, Modal, PhotoField } from "./ui";

export function PatientModal(props: FormProps & { patient?: Patient }) {
  const clinic = useClinic();
  const patient = props.patient;
  const [form, setForm] = createSignal<Record<string, string>>({
    name: patient?.name ?? "",
    document: showCpf(patient?.document ?? ""),
    birthDate: patient?.birthDate ?? "",
    phone: showPhone(patient?.phone ?? ""),
    email: patient?.email ?? "",
    insuranceId: patient?.insuranceId ?? "",
    insuranceCard: patient?.insuranceCard ?? "",
    notes: patient?.notes ?? "",
    photo: patient?.photo ?? "",
  });
  const [more, setMore] = createSignal(
    Boolean(patient?.insuranceId || patient?.insuranceCard || patient?.notes || patient?.photo),
  );
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [saving, save] = useSave();
  const submit = () =>
    void save(
      () => (patient ? put(`/api/patients/${patient.id}`, form()) : post("/api/patients", form())),
      tr("Paciente salvo.", "Patient saved.", "Paciente guardado."),
      (id) => {
        props.onSaved?.(id);
        props.onClose();
      },
    );
  const insurerName = () =>
    clinic.data().insurances.find((i) => i.id === form().insuranceId)?.name ??
    tr("Particular", "Self-pay", "Particular");
  return (
    <Modal
      heading={
        patient
          ? tr("Paciente", "Patient", "Paciente")
          : tr("Cadastrar paciente", "Add patient", "Registrar paciente")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <label class="field wide">
          <span>{tr("Nome completo", "Full name", "Nombre completo")}</span>
          <input data-autofocus value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
        </label>
        <CpfField
          label={tr("CPF", "Tax ID (CPF)", "CPF")}
          value={form().document}
          onChange={set("document")}
        />
        <DateField
          label={tr("Nascimento", "Birth date", "Nacimiento")}
          value={form().birthDate}
          onChange={set("birthDate")}
        />
        <PhoneField
          label={tr("Telefone", "Phone", "Teléfono")}
          value={form().phone}
          onChange={set("phone")}
        />
        <label class="field">
          <span>{tr("E-mail para lembrete", "Reminder email", "Correo para recordatorio")}</span>
          <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
        </label>
      </div>
      <Disclosure
        title={tr("Convênio, foto e observações", "Insurer, photo and notes", "Convenio, foto y notas")}
        summary={insurerName()}
        open={more()}
        onToggle={() => setMore(!more())}
      >
        <InsurancePicker
          label={tr("Convênio", "Insurer", "Convenio")}
          value={form().insuranceId}
          onChange={set("insuranceId")}
          extra={[{ value: "", label: tr("Particular", "Self-pay", "Particular") }]}
        />
        <label class="field">
          <span>{tr("Número da carteirinha", "Member card number", "Número de carné")}</span>
          <input value={form().insuranceCard} onInput={(e) => set("insuranceCard")(e.currentTarget.value)} />
        </label>
        <PhotoField
          label={tr("Foto do paciente", "Patient photo", "Foto del paciente")}
          value={form().photo}
          onChange={set("photo")}
          onError={(m) => clinic.notify(m, "warn")}
        />
        <label class="field wide">
          <span>{tr("Observações", "Notes", "Observaciones")}</span>
          <textarea rows={3} value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
        </label>
      </Disclosure>
      <FormActions saving={saving()} onCancel={props.onClose} onSave={submit} />
    </Modal>
  );
}
