import { createSignal, For, Show } from "solid-js";
import { brl, fmtDay, moneyInput, parseMoney, post, todayLocal } from "./api";
import { useClinic } from "./clinic-context";
import { Empty } from "./empty";
import { tr } from "./lang";
import { InsurancePicker } from "./picker-catalog";
import { PatientPicker } from "./picker-patient";
import { Tabs } from "./tabs";
import type { Bill, Data } from "./types";
import {
  Avatar,
  ConfirmModal,
  DateField,
  Info,
  Modal,
  Picker,
  RowMenu,
  StatusDot,
  useBusy,
  type RowMenuItem,
} from "./ui";
import { ReceiptModal } from "./bill-receipt";
import { statusLabel } from "./status";
import { MoneyField } from "./masked-input";
import { available, insuranceOfPatient } from "./options";
import { methodOptions } from "./payment-methods";

type Tab = "claims" | "denials";

export function Billing() {
  const clinic = useClinic();
  const [tab, setTab] = createSignal<Tab>("claims");
  const [modal, setModal] = createSignal<{ kind: string; bill?: Bill } | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [openOnly, setOpenOnly] = createSignal(false);
  const [receiptFor, setReceiptFor] = createSignal<string | null>(null);
  const [cancelFor, setCancelFor] = createSignal<Bill | null>(null);
  const [query, setQuery] = createSignal("");
  const [insurer, setInsurer] = createSignal("all");
  const [situation, setSituation] = createSignal("all");
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const open = (kind: string, bill?: Bill) => {
    setForm({
      amount: bill ? moneyInput(bill.balanceCents) : "",
      reason: "",
      appeal: "",
      outcome: "revertida",
      patientId: available(clinic.data().patients)[0]?.id ?? "",
      insuranceId: insuranceOfPatient(clinic.data(), available(clinic.data().patients)[0]?.id ?? ""),
      dueDate: todayLocal(),
      paidOn: todayLocal(),
      method: "",
    });
    setModal({ kind, bill });
  };
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    const current = modal();
    if (!current) return;
    try {
      if (current.kind === "receive")
        await post(`/api/bills/${current.bill!.id}/receive`, {
          amountCents: parseMoney(form().amount),
          paidOn: form().paidOn,
          method: form().method,
        });
      else if (current.kind === "glosa")
        await post(`/api/bills/${current.bill!.id}/glosa`, {
          reason: form().reason,
          amountCents: parseMoney(form().amount),
        });
      else if (current.kind === "new")
        await post("/api/bills", {
          patientId: form().patientId,
          insuranceId: form().insuranceId,
          amountCents: parseMoney(form().amount),
          dueDate: form().dueDate,
        });
      setModal(null);
      await clinic.reload();
      clinic.notify(tr("Faturamento atualizado.", "Billing updated.", "Facturación actualizada."));
    } catch (e) {
      clinic.notify((e as Error).message, true);
    }
  });
  const glosaAct = async (glosaId: string, kind: string) => {
    setForm({ ...form(), appeal: "", outcome: "revertida" });
    setModal({ kind: `${kind}:${glosaId}` });
  };
  const saveGlosa = guard(async () => {
    const current = modal();
    if (!current) return;
    const [kind, glosaId] = current.kind.split(":");
    try {
      if (kind === "appeal") await post(`/api/glosas/${glosaId}/appeal`, { appeal: form().appeal });
      else await post(`/api/glosas/${glosaId}/resolve`, { outcome: form().outcome });
      setModal(null);
      await clinic.reload();
      clinic.notify(tr("Glosa atualizada.", "Denial updated.", "Glosa actualizada."));
    } catch (e) {
      clinic.notify((e as Error).message, true);
    }
  });
  const totals = () => ({
    open: clinic.data().bills.reduce((s, b) => s + b.balanceCents, 0),
    received: clinic.data().bills.reduce((s, b) => s + b.paidCents, 0),
    glossed: clinic.data().bills.reduce((s, b) => s + b.glossedCents, 0),
  });
  const visibleBills = () => {
    const text = query().trim().toLowerCase();
    return clinic
      .data()
      .bills.filter(
        (b) =>
          (!openOnly() || b.balanceCents > 0) &&
          (insurer() === "all" || b.insuranceId === insurer()) &&
          (situation() === "all" || b.status === situation()) &&
          `${b.patientName} ${b.guideNumber}`.toLowerCase().includes(text),
      );
  };
  const filtering = () => Boolean(query().trim()) || insurer() !== "all" || situation() !== "all";
  const cancelBill = async () => {
    const bill = cancelFor();
    if (!bill) return;
    try {
      await post(`/api/bills/${bill.id}/cancel`, {});
      setCancelFor(null);
      await clinic.reload();
      clinic.notify(tr("Guia cancelada.", "Claim canceled.", "Guía cancelada."));
    } catch (e) {
      setCancelFor(null);
      clinic.notify((e as Error).message, true);
    }
  };
  const billItems = (bill: Bill): RowMenuItem[] => {
    const items: RowMenuItem[] = [];
    if (bill.status !== "cancelada" && bill.balanceCents > 0) {
      items.push({ label: tr("Receber", "Receive", "Cobrar"), onClick: () => open("receive", bill) });
      items.push({ label: tr("Glosa", "Denial", "Glosa"), onClick: () => open("glosa", bill) });
    }
    if (bill.paidCents > 0 || bill.hasPayments)
      items.push({ label: tr("Recibo", "Receipt", "Recibo"), onClick: () => setReceiptFor(bill.id) });
    if (bill.status !== "cancelada" && bill.paidCents === 0)
      items.push({
        label: tr("Cancelar guia", "Cancel claim", "Cancelar guía"),
        onClick: () => setCancelFor(bill),
      });
    return items;
  };
  const glosaItems = (glosa: Data["glosas"][number]): RowMenuItem[] => {
    const items: RowMenuItem[] = [];
    if (glosa.status === "aberta")
      items.push({
        label: tr("Recorrer", "Appeal", "Recurrir"),
        onClick: () => void glosaAct(glosa.id, "appeal"),
      });
    if (glosa.status === "aberta" || glosa.status === "em_recurso")
      items.push({
        label: tr("Decisão", "Decision", "Decisión"),
        onClick: () => void glosaAct(glosa.id, "resolve"),
      });
    return items;
  };
  return (
    <section>
      <div class="kpi-bar">
        <button
          type="button"
          class={openOnly() ? "kpi-badge active" : "kpi-badge"}
          aria-pressed={openOnly()}
          onClick={() => setOpenOnly(!openOnly())}
        >
          <span class="dot dot-aberta" aria-hidden="true" />
          <span>{tr("A receber", "Receivable", "Por cobrar")}</span>
          <strong>{brl(totals().open)}</strong>
        </button>
        <button type="button" class="kpi-badge" onClick={() => setTab("denials")}>
          <span class="dot dot-glosada" aria-hidden="true" />
          <span>{tr("Glosado", "Denied", "Glosado")}</span>
          <strong>{brl(totals().glossed)}</strong>
        </button>
        <span class="kpi-meta">
          <span>
            {tr("Recebido", "Received", "Recibido")} <strong>{brl(totals().received)}</strong>
          </span>
        </span>
      </div>
      <Tabs
        label={tr("Faturamento", "Billing", "Facturación")}
        items={[
          { key: "claims", label: tr("Guias", "Claims", "Guías") },
          { key: "denials", label: tr("Glosas", "Denials", "Glosas") },
        ]}
        active={tab()}
        onChange={setTab}
      >
        <Show when={tab() === "claims"}>
          <div class="toolbar">
            <Info
              text={tr(
                "A guia nasce do atendimento com o preço da tabela. Glosa é o corte do convênio: motivo registrado, recurso e decisão acompanhada.",
                "The claim comes from the visit at the table price. A denial is the insurer's cut: reason logged, appeal and decision tracked.",
                "La guía nace de la atención con el precio de la tabla. Glosa es el corte del convenio: motivo registrado, recurso y decisión con seguimiento.",
              )}
            />
            <label class="field grow">
              <span>{tr("Buscar guia", "Search claim", "Buscar guía")}</span>
              <input
                type="search"
                value={query()}
                onInput={(e) => setQuery(e.currentTarget.value)}
                placeholder={tr("Paciente ou número", "Patient or number", "Paciente o número")}
              />
            </label>
            <InsurancePicker
              label={tr("Filtrar convênio", "Filter insurer", "Filtrar convenio")}
              value={insurer()}
              onChange={setInsurer}
              includeArchived
              extra={[
                { value: "all", label: tr("Todos", "All", "Todos") },
                { value: "", label: tr("Particular", "Self-pay", "Particular") },
              ]}
            />
            <Picker
              label={tr("Situação", "Status", "Situación")}
              value={situation()}
              onChange={setSituation}
              options={[
                { value: "all", label: tr("Todas", "All", "Todas") },
                ...["aberta", "vencida", "glosa_parcial", "glosada", "recebida", "cancelada"].map(
                  (value) => ({
                    value,
                    label: statusLabel[value],
                  }),
                ),
              ]}
            />
            <button type="button" class="btn primary" onClick={() => open("new")}>
              {tr("Lançar conta", "Add bill", "Registrar cuenta")}
            </button>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>{tr("Guia", "Claim", "Guía")}</th>
                  <th>{tr("Paciente", "Patient", "Paciente")}</th>
                  <th>{tr("Convênio", "Insurer", "Convenio")}</th>
                  <th>{tr("Vencimento", "Due date", "Vencimiento")}</th>
                  <th class="right">{tr("Valor", "Amount", "Valor")}</th>
                  <th class="right">{tr("Recebido", "Received", "Recibido")}</th>
                  <th class="right">{tr("Saldo", "Balance", "Saldo")}</th>
                  <th>{tr("Situação", "Status", "Situación")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <For each={visibleBills()}>
                  {(bill) => (
                    <tr>
                      <td class="num">{bill.guideNumber}</td>
                      <td>
                        <span class="person">
                          <Avatar photo={bill.patientPhoto} name={bill.patientName} />
                          {bill.patientName}
                        </span>
                      </td>
                      <td>{bill.insuranceName}</td>
                      <td class="num">{fmtDay(bill.dueDate)}</td>
                      <td class="right num">{brl(bill.amountCents)}</td>
                      <td class="right num">{brl(bill.paidCents)}</td>
                      <td class="right num">{brl(bill.balanceCents)}</td>
                      <td>
                        <StatusDot status={bill.status} label={statusLabel[bill.status] ?? bill.status} />
                      </td>
                      <td class="row-actions">
                        <RowMenu
                          label={`${tr("Ações da guia", "Claim actions", "Acciones de la guía")} ${bill.guideNumber}`}
                          items={billItems(bill)}
                        />
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
          <Show when={!visibleBills().length}>
            <Empty
              text={
                filtering()
                  ? tr(
                      "Nenhuma guia com esse filtro.",
                      "No claims match this filter.",
                      "Ninguna guía con ese filtro.",
                    )
                  : openOnly()
                    ? tr("Nenhuma guia em aberto.", "No open claims.", "Ninguna guía abierta.")
                    : tr("Nenhuma guia lançada ainda.", "No claims yet.", "Aún no hay guías.")
              }
              action={
                filtering() || openOnly()
                  ? undefined
                  : tr("Lançar a primeira conta", "Add the first bill", "Registrar la primera cuenta")
              }
              onAction={() => open("new")}
            />
          </Show>
        </Show>
        <Show when={tab() === "denials"}>
          <Show when={!clinic.data().glosas.length}>
            <Empty
              text={tr(
                "Nenhuma glosa registrada. Ela é lançada no menu da guia.",
                "No denials recorded. Add one from a claim's menu.",
                "Ninguna glosa registrada. Se registra en el menú de la guía.",
              )}
              action={tr("Ver guias", "View claims", "Ver guías")}
              onAction={() => setTab("claims")}
            />
          </Show>
          <Show when={clinic.data().glosas.length}>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{tr("Guia", "Claim", "Guía")}</th>
                    <th>{tr("Motivo", "Reason", "Motivo")}</th>
                    <th class="right">{tr("Valor", "Amount", "Valor")}</th>
                    <th>{tr("Situação", "Status", "Situación")}</th>
                    <th>{tr("Recurso", "Appeal", "Recurso")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <For each={clinic.data().glosas}>
                    {(glosa) => (
                      <tr>
                        <td class="num">{glosa.guideNumber}</td>
                        <td>{glosa.reason}</td>
                        <td class="right num">{brl(glosa.amountCents)}</td>
                        <td>
                          <StatusDot
                            status={glosa.status === "revertida" ? "confirmado" : "faltou"}
                            label={statusLabel[glosa.status]}
                          />
                        </td>
                        <td>{glosa.appeal || "—"}</td>
                        <td class="row-actions">
                          <Show when={glosaItems(glosa).length > 0}>
                            <RowMenu
                              label={`${tr("Ações da glosa", "Denial actions", "Acciones de la glosa")} ${glosa.guideNumber}`}
                              items={glosaItems(glosa)}
                            />
                          </Show>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Show>
        </Show>
      </Tabs>
      <Show when={receiptFor()}>
        <ReceiptModal
          billId={receiptFor()!}
          onClose={() => setReceiptFor(null)}
          onError={(m) => clinic.notify(m, true)}
          onChanged={async () => {
            await clinic.reload();
            clinic.notify(tr("Recebimento estornado.", "Payment reversed.", "Cobro anulado."));
          }}
        />
      </Show>
      <Show when={cancelFor()}>
        <ConfirmModal
          heading={tr("Cancelar guia", "Cancel claim", "Cancelar guía")}
          message={tr(
            `A guia ${cancelFor()!.guideNumber} sai do saldo a receber e do relatório. Não é possível receber nem registrar glosa depois.`,
            `Claim ${cancelFor()!.guideNumber} leaves the receivable balance and the report. No payment or denial can be recorded afterwards.`,
            `La guía ${cancelFor()!.guideNumber} sale del saldo por cobrar y del informe. Después no se puede cobrar ni registrar glosa.`,
          )}
          confirmLabel={tr("Cancelar guia", "Cancel claim", "Cancelar guía")}
          danger
          onConfirm={cancelBill}
          onClose={() => setCancelFor(null)}
        />
      </Show>
      <Show when={modal()}>
        <Modal
          heading={
            modal()!.kind === "receive"
              ? tr("Registrar recebimento", "Record payment", "Registrar cobro")
              : modal()!.kind === "glosa"
                ? tr("Registrar glosa", "Record denial", "Registrar glosa")
                : modal()!.kind === "new"
                  ? tr("Lançar conta", "Add bill", "Registrar cuenta")
                  : modal()!.kind.startsWith("appeal")
                    ? tr("Recurso da glosa", "Denial appeal", "Recurso de la glosa")
                    : tr("Decisão da glosa", "Denial decision", "Decisión de la glosa")
          }
          onClose={() => setModal(null)}
        >
          <div class="form-grid">
            <Show when={modal()!.kind === "new"}>
              <PatientPicker
                label={tr("Paciente", "Patient", "Paciente")}
                value={form().patientId}
                onChange={(v) =>
                  setForm({ ...form(), patientId: v, insuranceId: insuranceOfPatient(clinic.data(), v) })
                }
              />
              <InsurancePicker
                label={tr("Convênio", "Insurer", "Convenio")}
                value={form().insuranceId}
                onChange={set("insuranceId")}
                extra={[{ value: "", label: tr("Particular", "Self-pay", "Particular") }]}
              />
              <DateField
                label={tr("Vencimento", "Due date", "Vencimiento")}
                value={form().dueDate}
                onChange={set("dueDate")}
              />
            </Show>
            <Show when={["receive", "glosa", "new"].includes(modal()!.kind)}>
              <MoneyField
                label={tr("Valor (R$)", "Amount (R$)", "Valor (R$)")}
                value={form().amount}
                onChange={set("amount")}
              />
            </Show>
            <Show when={modal()!.kind === "receive"}>
              <DateField
                label={tr("Data do recebimento", "Payment date", "Fecha del cobro")}
                value={form().paidOn}
                onChange={set("paidOn")}
              />
              <Picker
                label={tr("Forma de pagamento", "Payment method", "Forma de pago")}
                value={form().method}
                onChange={set("method")}
                options={methodOptions()}
              />
            </Show>
            <Show when={modal()!.kind === "glosa"}>
              <label class="field wide">
                <span>{tr("Motivo da glosa", "Denial reason", "Motivo de la glosa")}</span>
                <textarea
                  rows={3}
                  value={form().reason}
                  onInput={(e) => set("reason")(e.currentTarget.value)}
                />
              </label>
            </Show>
            <Show when={modal()!.kind.startsWith("appeal")}>
              <label class="field wide">
                <span>{tr("Texto do recurso", "Appeal text", "Texto del recurso")}</span>
                <textarea
                  rows={4}
                  value={form().appeal}
                  onInput={(e) => set("appeal")(e.currentTarget.value)}
                />
              </label>
            </Show>
            <Show when={modal()!.kind.startsWith("resolve")}>
              <Picker
                label={tr("Decisão do convênio", "Insurer decision", "Decisión del convenio")}
                value={form().outcome}
                onChange={set("outcome")}
                options={[
                  {
                    value: "revertida",
                    label: tr(
                      "Revertida — volta ao saldo",
                      "Reversed — back to balance",
                      "Revertida — vuelve al saldo",
                    ),
                  },
                  {
                    value: "mantida",
                    label: tr(
                      "Mantida — corte definitivo",
                      "Upheld — final cut",
                      "Mantenida — corte definitivo",
                    ),
                  },
                ]}
              />
            </Show>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setModal(null)}>
              {tr("Cancelar", "Cancel", "Cancelar")}
            </button>
            <button
              type="button"
              class="btn primary"
              disabled={saving()}
              onClick={() => (modal()!.kind.includes(":") ? saveGlosa() : save())}
            >
              {tr("Salvar", "Save", "Guardar")}
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
