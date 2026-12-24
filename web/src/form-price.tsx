import { createSignal, Show } from "solid-js";
import { del, moneyInput, parseMoney, put } from "./api";
import { useClinic } from "./clinic-context";
import { FormActions, useSave } from "./form-actions";
import { tr } from "./lang";
import { MoneyField } from "./masked-input";
import { InsurancePicker, ProcedurePicker } from "./picker-catalog";
import { Modal } from "./ui";

/** Preço de um procedimento na tabela de um convênio. */
export function PriceModal(props: { insuranceId?: string; procedureId?: string; onClose: () => void }) {
  const clinic = useClinic();
  const priceOf = (insuranceId: string, procedureId: string) =>
    clinic.data().prices.find((p) => p.insuranceId === insuranceId && p.procedureId === procedureId);
  const initial = () => priceOf(props.insuranceId ?? "", props.procedureId ?? "");
  const [form, setForm] = createSignal({
    insuranceId: props.insuranceId ?? "",
    procedureId: props.procedureId ?? "",
    price: initial() ? moneyInput(initial()!.priceCents) : "",
  });
  /** Só o preço preenchido pelo sistema é trocado ao mudar a escolha; o digitado fica. */
  let filled = Boolean(initial());
  const pick = (key: "insuranceId" | "procedureId") => (value: string) => {
    const next = { ...form(), [key]: value };
    const current = priceOf(next.insuranceId, next.procedureId);
    if (current) next.price = moneyInput(current.priceCents);
    else if (filled) next.price = "";
    filled = Boolean(current);
    setForm(next);
  };
  const chosen = () => priceOf(form().insuranceId, form().procedureId);
  const [saving, save] = useSave();
  const submit = () => {
    const { insuranceId, procedureId, price } = form();
    // Sem escolha explícita nada é gravado: nunca assumir o primeiro da lista.
    if (!insuranceId || !procedureId) {
      clinic.notify(
        tr(
          "Escolha o convênio e o procedimento do preço.",
          "Choose the insurer and the procedure for this price.",
          "Elija el convenio y el procedimiento del precio.",
        ),
        "warn",
      );
      return;
    }
    if (!parseMoney(price)) {
      clinic.notify(tr("Informe o preço.", "Enter the price.", "Informe el precio."), "warn");
      return;
    }
    void save(
      () => put("/api/insurance-prices", { insuranceId, procedureId, priceCents: parseMoney(price) }),
      tr("Preço da tabela salvo.", "Table price saved.", "Precio de la tabla guardado."),
      props.onClose,
    );
  };
  const remove = () =>
    void save(
      () => del(`/api/insurance-prices/${chosen()!.id}`),
      tr(
        "Preço removido. Vale o particular.",
        "Price removed. The self-pay price applies.",
        "Precio eliminado. Rige el particular.",
      ),
      props.onClose,
    );
  return (
    <Modal
      heading={
        chosen()
          ? tr("Editar preço", "Edit price", "Editar precio")
          : tr("Novo preço", "New price", "Nuevo precio")
      }
      onClose={props.onClose}
    >
      <div class="form-grid">
        <InsurancePicker
          label={tr("Convênio do preço", "Price insurer", "Convenio del precio")}
          value={form().insuranceId}
          onChange={pick("insuranceId")}
        />
        <ProcedurePicker
          label={tr("Procedimento do preço", "Price procedure", "Procedimiento del precio")}
          value={form().procedureId}
          onChange={pick("procedureId")}
        />
        <MoneyField
          label={tr("Preço do convênio (R$)", "Insurer price (R$)", "Precio del convenio (R$)")}
          value={form().price}
          onChange={(price) => {
            filled = false;
            setForm({ ...form(), price });
          }}
          placeholder="140,00"
        />
      </div>
      <FormActions
        saving={saving()}
        onCancel={props.onClose}
        onSave={submit}
        saveLabel={tr("Salvar preço", "Save price", "Guardar precio")}
      >
        <Show when={chosen()}>
          <button type="button" class="btn ghost danger" disabled={saving()} onClick={remove}>
            {tr("Remover preço", "Remove price", "Quitar precio")}
          </button>
        </Show>
      </FormActions>
    </Modal>
  );
}
