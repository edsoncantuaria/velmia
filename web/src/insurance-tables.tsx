import { For, Show } from "solid-js";
import { brl } from "./api";
import { ArchivedTag, useCatalogActions } from "./catalog-actions";
import { useClinic } from "./clinic-context";
import { Empty } from "./empty";
import { tr } from "./lang";
import { available } from "./options";
import type { Insurance, Procedure } from "./types";
import { RowMenu } from "./ui";

/** Menu de linha comum a convênios e procedimentos. */
const rowItems = <T extends { id: string; name: string; archivedAt: string }>(
  item: T,
  actions: ReturnType<typeof useCatalogActions>,
  onEdit: (item: T) => void,
) => [
  { label: tr("Editar", "Edit", "Editar"), onClick: () => onEdit(item) },
  {
    label: item.archivedAt ? tr("Reativar", "Restore", "Reactivar") : tr("Arquivar", "Archive", "Archivar"),
    onClick: () => void actions.toggle(item),
  },
  { label: tr("Excluir", "Delete", "Eliminar"), onClick: () => actions.ask(item) },
];

export function InsurerTable(props: { onNew: () => void; onEdit: (item: Insurance) => void }) {
  const clinic = useClinic();
  const actions = useCatalogActions("insurances", clinic);
  return (
    <>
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
            <For each={clinic.data().insurances}>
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
                      items={rowItems(ins, actions, props.onEdit)}
                    />
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!clinic.data().insurances.length}>
        <Empty
          text={tr("Nenhum convênio cadastrado.", "No insurers yet.", "Aún no hay convenios.")}
          action={tr("Cadastrar convênio", "Add insurer", "Registrar convenio")}
          onAction={props.onNew}
        />
      </Show>
      <actions.Confirm />
    </>
  );
}

export function ProcedureTable(props: { onNew: () => void; onEdit: (item: Procedure) => void }) {
  const clinic = useClinic();
  const actions = useCatalogActions("procedures", clinic);
  return (
    <>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Código", "Code", "Código")}</th>
              <th>{tr("Procedimento", "Procedure", "Procedimiento")}</th>
              <th class="right">{tr("Particular", "Self-pay", "Particular")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={clinic.data().procedures}>
              {(proc) => (
                <tr class={proc.archivedAt ? "archived" : ""}>
                  <td class="num">{proc.code}</td>
                  <td>
                    {proc.name}
                    <ArchivedTag archivedAt={proc.archivedAt} />
                  </td>
                  <td class="right num">{brl(proc.basePriceCents)}</td>
                  <td class="row-actions">
                    <RowMenu
                      label={`${tr("Ações do procedimento", "Procedure actions", "Acciones del procedimiento")} ${proc.code}`}
                      items={rowItems(proc, actions, props.onEdit)}
                    />
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!clinic.data().procedures.length}>
        <Empty
          text={tr("Nenhum procedimento cadastrado.", "No procedures yet.", "Aún no hay procedimientos.")}
          action={tr("Cadastrar procedimento", "Add procedure", "Registrar procedimiento")}
          onAction={props.onNew}
        />
      </Show>
      <actions.Confirm />
    </>
  );
}

/** Grade procedimento × convênio: cada célula abre o preço correspondente. */
export function PriceTable(props: {
  onPrice: (insuranceId: string, procedureId: string) => void;
  onNewInsurance: () => void;
  onNewProcedure: () => void;
  onNewPrice: () => void;
  hasPrices: boolean;
}) {
  const clinic = useClinic();
  const columns = () => available(clinic.data().insurances);
  const rows = () => available(clinic.data().procedures);
  const priceOf = (insuranceId: string, procedureId: string) =>
    clinic.data().prices.find((p) => p.insuranceId === insuranceId && p.procedureId === procedureId);
  return (
    <Show
      when={columns().length && rows().length}
      fallback={
        <Show
          when={columns().length}
          fallback={
            <Empty
              text={tr(
                "A tabela de preços precisa de um convênio.",
                "The price list needs an insurer.",
                "La tabla de precios necesita un convenio.",
              )}
              action={tr("Cadastrar convênio", "Add insurer", "Registrar convenio")}
              onAction={props.onNewInsurance}
            />
          }
        >
          <Empty
            text={tr(
              "A tabela de preços precisa de um procedimento.",
              "The price list needs a procedure.",
              "La tabla de precios necesita un procedimiento.",
            )}
            action={tr("Cadastrar procedimento", "Add procedure", "Registrar procedimiento")}
            onAction={props.onNewProcedure}
          />
        </Show>
      }
    >
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Procedimento", "Procedure", "Procedimiento")}</th>
              <th class="right">{tr("Particular", "Self-pay", "Particular")}</th>
              <For each={columns()}>{(ins) => <th class="right">{ins.name}</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {(proc) => (
                <tr>
                  <td>{proc.name}</td>
                  <td class="right num">{brl(proc.basePriceCents)}</td>
                  <For each={columns()}>
                    {(ins) => (
                      <td class="right num">
                        <button
                          type="button"
                          class="cell-btn num"
                          aria-label={`${tr("Preço de", "Price of", "Precio de")} ${proc.name} · ${ins.name}`}
                          onClick={() => props.onPrice(ins.id, proc.id)}
                        >
                          {priceOf(ins.id, proc.id) ? brl(priceOf(ins.id, proc.id)!.priceCents) : "—"}
                        </button>
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!props.hasPrices}>
        <Empty
          text={tr(
            "Nenhum preço por convênio: vale o particular.",
            "No insurer prices yet: the self-pay price applies.",
            "Sin precios por convenio: rige el particular.",
          )}
          action={tr("Cadastrar preço", "Add price", "Registrar precio")}
          onAction={props.onNewPrice}
        />
      </Show>
    </Show>
  );
}
