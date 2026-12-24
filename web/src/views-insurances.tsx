import { createSignal, For, Show } from "solid-js";
import { brl, del, moneyInput, parseMoney, post, put } from "./api";
import { ArchivedTag, useCatalogActions } from "./catalog-actions";
import { tr } from "./lang";
import { MoneyField } from "./masked-input";
import { available } from "./options";
import type { Data, Insurance, Notify, Procedure } from "./types";
import { Info, Modal, Picker, RowMenu, useBusy } from "./ui";

export function Insurances(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [insurance, setInsurance] = createSignal({
    name: "",
    ansCode: "",
    paymentDays: "30",
  });
  const [procedure, setProcedure] = createSignal({ code: "", name: "", price: "" });
  const [priceForm, setPriceForm] = createSignal({
    insuranceId: "",
    procedureId: "",
    price: "",
  });
  const [saving, guard] = useBusy();
  const insurers = useCatalogActions("insurances", props);
  const procedures = useCatalogActions("procedures", props);
  const [edit, setEdit] = createSignal<{ kind: "insurances" | "procedures"; id: string } | null>(null);
  const [fields, setFields] = createSignal<Record<string, string>>({});
  const editField = (key: string) => (value: string) => setFields({ ...fields(), [key]: value });
  const editInsurance = (ins: Insurance) => {
    setFields({ name: ins.name, ansCode: ins.ansCode, paymentDays: String(ins.paymentDays) });
    setEdit({ kind: "insurances", id: ins.id });
  };
  const editProcedure = (proc: Procedure) => {
    setFields({ code: proc.code, name: proc.name, price: moneyInput(proc.basePriceCents) });
    setEdit({ kind: "procedures", id: proc.id });
  };
  const saveEdit = () => {
    const { kind, id } = edit()!;
    const f = fields();
    const payload =
      kind === "insurances"
        ? {
            name: f.name,
            ansCode: f.ansCode,
            paymentDays: f.paymentDays === "" ? 30 : Number(f.paymentDays),
          }
        : { code: f.code, name: f.name, basePriceCents: parseMoney(f.price) };
    void run(
      () => put(`/api/${kind}/${id}`, payload),
      tr("Cadastro atualizado.", "Entry updated.", "Registro actualizado."),
      () => setEdit(null),
    );
  };
  const rowItems = <T extends { id: string; name: string; archivedAt: string }>(
    item: T,
    actions: typeof insurers,
    onEdit: (item: T) => void,
  ) => [
    { label: tr("Editar", "Edit", "Editar"), onClick: () => onEdit(item) },
    {
      label: item.archivedAt ? tr("Reativar", "Restore", "Reactivar") : tr("Arquivar", "Archive", "Archivar"),
      onClick: () => void actions.toggle(item),
    },
    { label: tr("Excluir", "Delete", "Eliminar"), onClick: () => actions.ask(item) },
  ];
  /** Escolhidos os dois, o preço já cadastrado aparece no campo. */
  const pickPrice = (next: { insuranceId: string; procedureId: string }) => {
    const current = priceOf(next.insuranceId, next.procedureId);
    setPriceForm({ ...next, price: current ? moneyInput(current.priceCents) : "" });
  };
  const chosenPrice = () => priceOf(priceForm().insuranceId, priceForm().procedureId);
  const columns = () => available(props.data.insurances);
  const run = (fn: () => Promise<unknown>, message: string, clear: () => void) =>
    guard(async () => {
      try {
        await fn();
        clear();
        props.notify(message);
        await props.reload();
      } catch (e) {
        props.notify((e as Error).message, true);
      }
    })();
  const savePrice = () => {
    const { insuranceId, procedureId, price } = priceForm();
    // Sem escolha explícita nada é gravado: nunca assumir o primeiro da lista.
    if (!insuranceId || !procedureId) {
      props.notify(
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
      props.notify(tr("Informe o preço.", "Enter the price.", "Informe el precio."), "warn");
      return;
    }
    void run(
      () => put("/api/insurance-prices", { insuranceId, procedureId, priceCents: parseMoney(price) }),
      tr("Preço da tabela salvo.", "Table price saved.", "Precio de la tabla guardado."),
      () => setPriceForm({ ...priceForm(), price: "" }),
    );
  };
  const priceOf = (insuranceId: string, procedureId: string) =>
    props.data.prices.find((p) => p.insuranceId === insuranceId && p.procedureId === procedureId);
  return (
    <section>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Convênio", "Insurer", "Convenio")}</th>
              <th>{tr("Registro ANS", "ANS registry", "Registro ANS")}</th>
              <th>{tr("Prazo de pagamento", "Payment term", "Plazo de pago")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={props.data.insurances}>
              {(ins) => (
                <tr class={ins.archivedAt ? "archived" : ""}>
                  <td>
                    {ins.name}
                    <ArchivedTag archivedAt={ins.archivedAt} />
                  </td>
                  <td class="num">{ins.ansCode || "—"}</td>
                  <td class="num">
                    {ins.paymentDays} {tr("dias", "days", "días")}
                  </td>
                  <td class="row-actions">
                    <RowMenu
                      label={`${tr("Ações de", "Actions for", "Acciones de")} ${ins.name}`}
                      items={rowItems(ins, insurers, editInsurance)}
                    />
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!props.data.insurances.length}>
        <p class="empty">{tr("Nenhum convênio cadastrado.", "No insurers yet.", "Aún no hay convenios.")}</p>
      </Show>
      <div class="toolbar">
        <label class="field">
          <span>{tr("Nome do convênio", "Insurer name", "Nombre del convenio")}</span>
          <input
            value={insurance().name}
            onInput={(e) => setInsurance({ ...insurance(), name: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>{tr("Registro ANS", "ANS registry", "Registro ANS")}</span>
          <input
            inputMode="numeric"
            maxLength={6}
            value={insurance().ansCode}
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
              setInsurance({ ...insurance(), ansCode: e.currentTarget.value });
            }}
          />
        </label>
        <label class="field">
          <span>{tr("Prazo (dias)", "Term (days)", "Plazo (días)")}</span>
          <input
            inputMode="numeric"
            value={insurance().paymentDays}
            maxLength={3}
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
              setInsurance({ ...insurance(), paymentDays: e.currentTarget.value });
            }}
          />
        </label>
        <button
          type="button"
          class="btn ghost"
          disabled={saving()}
          onClick={() =>
            run(
              () =>
                post("/api/insurances", {
                  ...insurance(),
                  paymentDays: insurance().paymentDays === "" ? 30 : Number(insurance().paymentDays),
                }),
              tr("Convênio cadastrado.", "Insurer added.", "Convenio registrado."),
              () => setInsurance({ name: "", ansCode: "", paymentDays: "30" }),
            )
          }
        >
          {tr("Cadastrar convênio", "Add insurer", "Registrar convenio")}
        </button>
      </div>
      <h2 class="section-title">
        {tr("Tabela de procedimentos", "Procedure table", "Tabla de procedimientos")}
        <Info
          text={tr(
            "O valor particular vale quando não há preço do convênio. A guia nasce com o preço da tabela do convênio do paciente.",
            "The self-pay price applies when the insurer has no price. The claim uses the price from the patient's insurer table.",
            "El valor particular rige si el convenio no tiene precio. La guía nace con el precio de la tabla del convenio del paciente.",
          )}
        />
      </h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Código", "Code", "Código")}</th>
              <th>{tr("Procedimento", "Procedure", "Procedimiento")}</th>
              <th class="right">{tr("Particular", "Self-pay", "Particular")}</th>
              <For each={columns()}>{(ins) => <th class="right">{ins.name}</th>}</For>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={props.data.procedures}>
              {(proc) => (
                <tr class={proc.archivedAt ? "archived" : ""}>
                  <td class="num">{proc.code}</td>
                  <td>
                    {proc.name}
                    <ArchivedTag archivedAt={proc.archivedAt} />
                  </td>
                  <td class="right num">{brl(proc.basePriceCents)}</td>
                  <For each={columns()}>
                    {(ins) => (
                      <td class="right num">
                        {priceOf(ins.id, proc.id) ? brl(priceOf(ins.id, proc.id)!.priceCents) : "—"}
                      </td>
                    )}
                  </For>
                  <td class="row-actions">
                    <RowMenu
                      label={`${tr("Ações do procedimento", "Procedure actions", "Acciones del procedimiento")} ${proc.code}`}
                      items={rowItems(proc, procedures, editProcedure)}
                    />
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!props.data.procedures.length}>
        <p class="empty">
          {tr("Nenhum procedimento cadastrado.", "No procedures yet.", "Aún no hay procedimientos.")}
        </p>
      </Show>
      <div class="toolbar">
        <label class="field">
          <span>{tr("Código", "Code", "Código")}</span>
          <input
            value={procedure().code}
            onInput={(e) => setProcedure({ ...procedure(), code: e.currentTarget.value })}
            placeholder="10101012"
          />
        </label>
        <label class="field grow">
          <span>{tr("Procedimento", "Procedure", "Procedimiento")}</span>
          <input
            value={procedure().name}
            onInput={(e) => setProcedure({ ...procedure(), name: e.currentTarget.value })}
          />
        </label>
        <MoneyField
          label={tr("Valor particular (R$)", "Self-pay price (R$)", "Valor particular (R$)")}
          value={procedure().price}
          onChange={(price) => setProcedure({ ...procedure(), price })}
          placeholder="250,00"
        />
        <button
          type="button"
          class="btn ghost"
          disabled={saving()}
          onClick={() =>
            run(
              () =>
                post("/api/procedures", {
                  code: procedure().code,
                  name: procedure().name,
                  basePriceCents: parseMoney(procedure().price),
                }),
              tr("Procedimento cadastrado.", "Procedure added.", "Procedimiento registrado."),
              () => setProcedure({ code: "", name: "", price: "" }),
            )
          }
        >
          {tr("Cadastrar", "Add", "Registrar")}
        </button>
      </div>
      <div class="toolbar">
        <Picker
          label={tr("Convênio do preço", "Price insurer", "Convenio del precio")}
          value={priceForm().insuranceId}
          onChange={(v) => pickPrice({ insuranceId: v, procedureId: priceForm().procedureId })}
          options={columns().map((i) => ({ value: i.id, label: i.name }))}
        />
        <Picker
          label={tr("Procedimento do preço", "Price procedure", "Procedimiento del precio")}
          value={priceForm().procedureId}
          onChange={(v) => pickPrice({ insuranceId: priceForm().insuranceId, procedureId: v })}
          options={available(props.data.procedures).map((p) => ({ value: p.id, label: p.name }))}
        />
        <MoneyField
          label={tr("Preço do convênio (R$)", "Insurer price (R$)", "Precio del convenio (R$)")}
          value={priceForm().price}
          onChange={(price) => setPriceForm({ ...priceForm(), price })}
          placeholder="140,00"
        />
        <button type="button" class="btn primary" disabled={saving()} onClick={savePrice}>
          {tr("Salvar preço", "Save price", "Guardar precio")}
        </button>
        <Show when={chosenPrice()}>
          <button
            type="button"
            class="btn ghost danger"
            disabled={saving()}
            onClick={() =>
              run(
                () => del(`/api/insurance-prices/${chosenPrice()!.id}`),
                tr(
                  "Preço removido. Vale o particular.",
                  "Price removed. The self-pay price applies.",
                  "Precio eliminado. Rige el particular.",
                ),
                () => setPriceForm({ ...priceForm(), price: "" }),
              )
            }
          >
            {tr("Remover preço", "Remove price", "Quitar precio")}
          </button>
        </Show>
      </div>
      <insurers.Confirm />
      <procedures.Confirm />
      <Show when={edit()}>
        <Modal
          heading={
            edit()!.kind === "insurances"
              ? tr("Editar convênio", "Edit insurer", "Editar convenio")
              : tr("Editar procedimento", "Edit procedure", "Editar procedimiento")
          }
          onClose={() => setEdit(null)}
        >
          <div class="form-grid">
            <label class="field wide">
              <span>{tr("Nome", "Name", "Nombre")}</span>
              <input value={fields().name} onInput={(e) => editField("name")(e.currentTarget.value)} />
            </label>
            <Show
              when={edit()!.kind === "insurances"}
              fallback={
                <>
                  <label class="field">
                    <span>{tr("Código", "Code", "Código")}</span>
                    <input value={fields().code} onInput={(e) => editField("code")(e.currentTarget.value)} />
                  </label>
                  <MoneyField
                    label={tr("Valor particular (R$)", "Self-pay price (R$)", "Valor particular (R$)")}
                    value={fields().price}
                    onChange={editField("price")}
                  />
                </>
              }
            >
              <label class="field">
                <span>{tr("Registro ANS", "ANS registry", "Registro ANS")}</span>
                <input
                  inputMode="numeric"
                  maxLength={6}
                  value={fields().ansCode}
                  onInput={(e) => {
                    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
                    editField("ansCode")(e.currentTarget.value);
                  }}
                />
              </label>
              <label class="field">
                <span>{tr("Prazo (dias)", "Term (days)", "Plazo (días)")}</span>
                <input
                  inputMode="numeric"
                  maxLength={3}
                  value={fields().paymentDays}
                  onInput={(e) => {
                    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
                    editField("paymentDays")(e.currentTarget.value);
                  }}
                />
              </label>
            </Show>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setEdit(null)}>
              {tr("Cancelar", "Cancel", "Cancelar")}
            </button>
            <button type="button" class="btn primary" disabled={saving()} onClick={saveEdit}>
              {tr("Salvar", "Save", "Guardar")}
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
