import { createSignal } from "solid-js";
import { moneyInput, parseMoney, post, put } from "./api";
import { FormActions, useSave, type FormProps } from "./form-actions";
import { tr } from "./lang";
import { MoneyField } from "./masked-input";
import type { Insurance, Procedure, Room } from "./types";
import { Modal } from "./ui";

const digitsOnly = (input: HTMLInputElement) => (input.value = input.value.replace(/\D/g, ""));

export function InsuranceModal(props: FormProps & { insurance?: Insurance }) {
  const [form, setForm] = createSignal({
    name: props.insurance?.name ?? "",
    ansCode: props.insurance?.ansCode ?? "",
    paymentDays: String(props.insurance?.paymentDays ?? 30),
  });
  const [saving, save] = useSave();
  const submit = () => {
    const current = props.insurance;
    const payload = {
      ...form(),
      paymentDays: form().paymentDays === "" ? 30 : Number(form().paymentDays),
    };
    void save(
      () => (current ? put(`/api/insurances/${current.id}`, payload) : post("/api/insurances", payload)),
      current
        ? tr("Cadastro atualizado.", "Entry updated.", "Registro actualizado.")
        : tr("Convênio cadastrado.", "Insurer added.", "Convenio registrado."),
      (id) => {
        props.onSaved?.(id);
        props.onClose();
      },
    );
  };
  return (
    <Modal
      heading={
        props.insurance
          ? tr("Editar convênio", "Edit insurer", "Editar convenio")
          : tr("Novo convênio", "New insurer", "Nuevo convenio")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <label class="field wide">
          <span>{tr("Nome do convênio", "Insurer name", "Nombre del convenio")}</span>
          <input
            data-autofocus
            value={form().name}
            onInput={(e) => setForm({ ...form(), name: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>{tr("Registro ANS", "ANS registry", "Registro ANS")}</span>
          <input
            inputMode="numeric"
            maxLength={6}
            value={form().ansCode}
            onInput={(e) => setForm({ ...form(), ansCode: digitsOnly(e.currentTarget) })}
          />
        </label>
        <label class="field">
          <span>{tr("Prazo (dias)", "Term (days)", "Plazo (días)")}</span>
          <input
            inputMode="numeric"
            maxLength={3}
            value={form().paymentDays}
            onInput={(e) => setForm({ ...form(), paymentDays: digitsOnly(e.currentTarget) })}
          />
        </label>
      </div>
      <FormActions saving={saving()} onCancel={props.onClose} onSave={submit} />
    </Modal>
  );
}

export function ProcedureModal(props: FormProps & { procedure?: Procedure }) {
  const [form, setForm] = createSignal({
    code: props.procedure?.code ?? "",
    name: props.procedure?.name ?? "",
    price: props.procedure ? moneyInput(props.procedure.basePriceCents) : "",
  });
  const [saving, save] = useSave();
  const submit = () => {
    const current = props.procedure;
    const payload = { code: form().code, name: form().name, basePriceCents: parseMoney(form().price) };
    void save(
      () => (current ? put(`/api/procedures/${current.id}`, payload) : post("/api/procedures", payload)),
      current
        ? tr("Cadastro atualizado.", "Entry updated.", "Registro actualizado.")
        : tr("Procedimento cadastrado.", "Procedure added.", "Procedimiento registrado."),
      (id) => {
        props.onSaved?.(id);
        props.onClose();
      },
    );
  };
  return (
    <Modal
      heading={
        props.procedure
          ? tr("Editar procedimento", "Edit procedure", "Editar procedimiento")
          : tr("Novo procedimento", "New procedure", "Nuevo procedimiento")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <label class="field wide">
          <span>{tr("Nome do procedimento", "Procedure name", "Nombre del procedimiento")}</span>
          <input
            data-autofocus
            value={form().name}
            onInput={(e) => setForm({ ...form(), name: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>{tr("Código", "Code", "Código")}</span>
          <input
            value={form().code}
            onInput={(e) => setForm({ ...form(), code: e.currentTarget.value })}
            placeholder="10101012"
          />
        </label>
        <MoneyField
          label={tr("Valor particular (R$)", "Self-pay price (R$)", "Valor particular (R$)")}
          value={form().price}
          onChange={(price) => setForm({ ...form(), price })}
          placeholder="250,00"
        />
      </div>
      <FormActions saving={saving()} onCancel={props.onClose} onSave={submit} />
    </Modal>
  );
}

export function RoomModal(props: FormProps & { room?: Room }) {
  const [form, setForm] = createSignal({ name: props.room?.name ?? "", kind: props.room?.kind ?? "" });
  const [saving, save] = useSave();
  const submit = () => {
    const current = props.room;
    void save(
      () => (current ? put(`/api/rooms/${current.id}`, form()) : post("/api/rooms", form())),
      current
        ? tr("Sala salva.", "Room saved.", "Sala guardada.")
        : tr("Sala cadastrada.", "Room added.", "Sala registrada."),
      (id) => {
        props.onSaved?.(id);
        props.onClose();
      },
    );
  };
  return (
    <Modal
      heading={
        props.room ? tr("Editar sala", "Edit room", "Editar sala") : tr("Nova sala", "New room", "Nueva sala")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <label class="field">
          <span>{tr("Nome da sala", "Room name", "Nombre de la sala")}</span>
          <input
            data-autofocus
            value={form().name}
            onInput={(e) => setForm({ ...form(), name: e.currentTarget.value })}
            placeholder={tr("Sala 4", "Room 4", "Sala 4")}
          />
        </label>
        <label class="field">
          <span>{tr("Uso", "Use", "Uso")}</span>
          <input
            value={form().kind}
            onInput={(e) => setForm({ ...form(), kind: e.currentTarget.value })}
            placeholder={tr("Consultório", "Exam room", "Consultorio")}
          />
        </label>
      </div>
      <FormActions saving={saving()} onCancel={props.onClose} onSave={submit} />
    </Modal>
  );
}
