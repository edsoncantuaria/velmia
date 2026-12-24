import { createSignal } from "solid-js";
import { post, put } from "./api";
import { useClinic } from "./clinic-context";
import { FormActions, useSave, type FormProps } from "./form-actions";
import { tr } from "./lang";
import { PhoneField } from "./masked-input";
import { showPhone } from "./masks";
import type { Professional } from "./types";
import { Modal, PhotoField, Picker } from "./ui";

export function ProfessionalModal(props: FormProps & { professional?: Professional }) {
  const clinic = useClinic();
  const prof = props.professional;
  const [form, setForm] = createSignal<Record<string, string>>({
    name: prof?.name ?? "",
    specialty: prof?.specialty ?? "",
    council: prof?.council ?? "",
    email: prof?.email ?? "",
    phone: showPhone(prof?.phone ?? ""),
    photo: prof?.photo ?? "",
    active: prof && !prof.active ? "nao" : "sim",
  });
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [saving, save] = useSave();
  const submit = () => {
    const payload = { ...form(), active: form().active === "sim" };
    void save(
      () => (prof ? put(`/api/professionals/${prof.id}`, payload) : post("/api/professionals", payload)),
      tr("Profissional salvo.", "Professional saved.", "Profesional guardado."),
      (id) => {
        props.onSaved?.(id);
        props.onClose();
      },
    );
  };
  return (
    <Modal
      heading={
        prof
          ? tr("Profissional", "Professional", "Profesional")
          : tr("Cadastrar profissional", "Add professional", "Registrar profesional")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <PhotoField
          label={tr("Foto do profissional", "Professional photo", "Foto del profesional")}
          value={form().photo}
          onChange={set("photo")}
          onError={(m) => clinic.notify(m, "warn")}
        />
        <label class="field">
          <span>{tr("Nome completo", "Full name", "Nombre completo")}</span>
          <input data-autofocus value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
        </label>
        <label class="field">
          <span>{tr("Especialidade", "Specialty", "Especialidad")}</span>
          <input
            value={form().specialty}
            onInput={(e) => set("specialty")(e.currentTarget.value)}
            placeholder={tr(
              "Cardiologia, Odontologia…",
              "Cardiology, Dentistry…",
              "Cardiología, Odontología…",
            )}
          />
        </label>
        <label class="field">
          <span>{tr("Registro (CRM/CRO)", "License (CRM/CRO)", "Registro (CRM/CRO)")}</span>
          <input
            value={form().council}
            onInput={(e) => set("council")(e.currentTarget.value.toUpperCase())}
          />
        </label>
        <label class="field">
          <span>{tr("E-mail", "Email", "Correo")}</span>
          <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
        </label>
        <PhoneField
          label={tr("Telefone", "Phone", "Teléfono")}
          value={form().phone}
          onChange={set("phone")}
        />
        <Picker
          label={tr("Situação", "Status", "Situación")}
          value={form().active}
          onChange={set("active")}
          options={[
            { value: "sim", label: tr("Ativo na agenda", "Active on schedule", "Activo en la agenda") },
            { value: "nao", label: tr("Inativo", "Inactive", "Inactivo") },
          ]}
        />
      </div>
      <FormActions saving={saving()} onCancel={props.onClose} onSave={submit} />
    </Modal>
  );
}
