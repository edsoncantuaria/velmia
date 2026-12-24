import { createSignal, For, onMount, Show } from "solid-js";
import { api, brl, fmtDay, post } from "./api";
import { methodLabel } from "./payment-methods";
import { tr } from "./lang";
import { statusLabel } from "./status";
import { ConfirmModal, Modal } from "./ui";
import { LoadState } from "./load-state";

interface Receipt {
  clinicName: string;
  guideNumber: string;
  patientName: string;
  insuranceName: string;
  amountCents: number;
  paidCents: number;
  glossedCents: number;
  balanceCents: number;
  status: string;
  payments: {
    id: string;
    number: string;
    amountCents: number;
    paidOn: string;
    method: string;
    reversedAt: string;
  }[];
}

/** Recibo da guia: uma linha numerada por recebimento (parcial ou total). */
export function ReceiptModal(props: {
  billId: string;
  onClose: () => void;
  onError: (m: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [receipt, setReceipt] = createSignal<Receipt | null>(null);
  const [reversing, setReversing] = createSignal<Receipt["payments"][number] | null>(null);
  const load = async () => {
    try {
      setReceipt(await api<Receipt>(`/api/bills/${props.billId}/receipt`));
    } catch (e) {
      props.onError((e as Error).message);
      props.onClose();
    }
  };
  onMount(load);
  const reverse = async () => {
    try {
      await post(`/api/bill-payments/${reversing()!.id}/reverse`, {});
      setReversing(null);
      await load();
      await props.onChanged();
    } catch (e) {
      setReversing(null);
      props.onError((e as Error).message);
    }
  };
  return (
    <Modal heading={tr("Recibo da guia", "Claim receipt", "Recibo de la guía")} onClose={props.onClose}>
      <Show when={receipt()} fallback={<LoadState />}>
        {(r) => (
          <div class="receipt">
            <p>
              <strong>{r().clinicName}</strong>
              <small>
                {tr("Guia", "Claim", "Guía")} {r().guideNumber} · {r().patientName} · {r().insuranceName}
              </small>
            </p>
            <table class="table">
              <thead>
                <tr>
                  <th>{tr("Recibo", "Receipt", "Recibo")}</th>
                  <th>{tr("Data", "Date", "Fecha")}</th>
                  <th class="right">{tr("Valor", "Amount", "Valor")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <For each={r().payments}>
                  {(line) => (
                    <tr class={line.reversedAt ? "reversed" : ""}>
                      <td class="num">{line.number}</td>
                      <td class="num">
                        {fmtDay(line.paidOn)}
                        <small class="block">{methodLabel(line.method)}</small>
                      </td>
                      <td class="right num">{brl(line.amountCents)}</td>
                      <td class="row-actions">
                        <Show
                          when={!line.reversedAt}
                          fallback={<span class="tag">{tr("Estornado", "Reversed", "Anulado")}</span>}
                        >
                          <Show when={line.id !== "previous"}>
                            <button type="button" class="link danger" onClick={() => setReversing(line)}>
                              {tr("Estornar", "Reverse", "Anular")}
                            </button>
                          </Show>
                        </Show>
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <Show when={!r().payments.length}>
              <p class="empty">
                {tr(
                  "Nenhum recebimento nesta guia.",
                  "No payments on this claim.",
                  "Ningún cobro en esta guía.",
                )}
              </p>
            </Show>
            <dl class="receipt-sum">
              <dt>{tr("Valor da guia", "Claim amount", "Valor de la guía")}</dt>
              <dd class="num">{brl(r().amountCents)}</dd>
              <dt>{tr("Glosado", "Denied", "Glosado")}</dt>
              <dd class="num">{brl(r().glossedCents)}</dd>
              <dt>{tr("Recebido", "Received", "Recibido")}</dt>
              <dd class="num">{brl(r().paidCents)}</dd>
              <dt>{tr("Saldo", "Balance", "Saldo")}</dt>
              <dd class="num">{brl(r().balanceCents)}</dd>
              <dt>{tr("Situação", "Status", "Situación")}</dt>
              <dd>{statusLabel[r().status]}</dd>
            </dl>
            <div class="modal-actions">
              <span class="spacer" />
              <button type="button" class="btn outline" onClick={() => window.print()}>
                {tr("Imprimir recibo", "Print receipt", "Imprimir recibo")}
              </button>
            </div>
          </div>
        )}
      </Show>
      <Show when={reversing()}>
        <ConfirmModal
          heading={tr("Estornar recebimento", "Reverse payment", "Anular cobro")}
          message={tr(
            `O recibo ${reversing()?.number} fica marcado como estornado e o valor volta ao saldo da guia.`,
            `Receipt ${reversing()?.number} is marked as reversed and the amount returns to the claim balance.`,
            `El recibo ${reversing()?.number} queda anulado y el valor vuelve al saldo de la guía.`,
          )}
          confirmLabel={tr("Estornar", "Reverse", "Anular")}
          danger
          onConfirm={reverse}
          onClose={() => setReversing(null)}
        />
      </Show>
    </Modal>
  );
}
