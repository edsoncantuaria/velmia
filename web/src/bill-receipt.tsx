import { createSignal, For, onMount, Show } from "solid-js";
import { api, brl, fmtDay } from "./api";
import { tr } from "./lang";
import { statusLabel } from "./status";
import { Modal } from "./ui";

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
  payments: { id: string; number: string; amountCents: number; paidOn: string }[];
}

/** Recibo da guia: uma linha numerada por recebimento (parcial ou total). */
export function ReceiptModal(props: { billId: string; onClose: () => void; onError: (m: string) => void }) {
  const [receipt, setReceipt] = createSignal<Receipt | null>(null);
  onMount(async () => {
    try {
      setReceipt(await api<Receipt>(`/api/bills/${props.billId}/receipt`));
    } catch (e) {
      props.onError((e as Error).message);
      props.onClose();
    }
  });
  return (
    <Modal heading={tr("Recibo da guia", "Claim receipt", "Recibo de la guía")} onClose={props.onClose}>
      <Show when={receipt()}>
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
                </tr>
              </thead>
              <tbody>
                <For each={r().payments}>
                  {(line) => (
                    <tr>
                      <td class="num">{line.number}</td>
                      <td class="num">{fmtDay(line.paidOn)}</td>
                      <td class="right num">{brl(line.amountCents)}</td>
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
          </div>
        )}
      </Show>
    </Modal>
  );
}
