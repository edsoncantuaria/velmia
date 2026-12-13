import { createSignal, For, Show } from "solid-js";
import { brl, fmtDay, moneyInput, parseMoney, post, todayLocal } from "./api";
import type { Bill, Data, Notify } from "./types";
import { Avatar, DateField, Info, Modal, Picker, RowMenu, StatusDot, type RowMenuItem } from "./ui";
import { statusLabel } from "./views1";

export function Billing(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [modal, setModal] = createSignal<{ kind: string; bill?: Bill } | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [openOnly, setOpenOnly] = createSignal(false);
  const [glosasHighlight, setGlosasHighlight] = createSignal(false);
  let glosasHeading: HTMLHeadingElement | undefined;
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const open = (kind: string, bill?: Bill) => {
    setForm({
      amount: bill ? moneyInput(bill.balanceCents) : "",
      reason: "",
      appeal: "",
      outcome: "revertida",
      patientId: props.data.patients[0]?.id ?? "",
      insuranceId: "",
      dueDate: todayLocal(),
    });
    setModal({ kind, bill });
  };
  const save = async () => {
    const current = modal();
    if (!current) return;
    try {
      if (current.kind === "receive")
        await post(`/api/bills/${current.bill!.id}/receive`, {
          amountCents: parseMoney(form().amount),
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
      props.notify("Faturamento atualizado.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const glosaAct = async (glosaId: string, kind: string) => {
    setForm({ ...form(), appeal: "", outcome: "revertida" });
    setModal({ kind: `${kind}:${glosaId}` });
  };
  const saveGlosa = async () => {
    const current = modal();
    if (!current) return;
    const [kind, glosaId] = current.kind.split(":");
    try {
      if (kind === "appeal") await post(`/api/glosas/${glosaId}/appeal`, { appeal: form().appeal });
      else await post(`/api/glosas/${glosaId}/resolve`, { outcome: form().outcome });
      setModal(null);
      props.notify("Glosa atualizada.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const totals = () => ({
    open: props.data.bills.reduce((s, b) => s + b.balanceCents, 0),
    received: props.data.bills.reduce((s, b) => s + b.paidCents, 0),
    glossed: props.data.bills.reduce((s, b) => s + b.glossedCents, 0),
  });
  const visibleBills = () => props.data.bills.filter((b) => !openOnly() || b.balanceCents > 0);
  const focusGlosas = () => {
    glosasHeading?.scrollIntoView({ behavior: "smooth", block: "start" });
    setGlosasHighlight(true);
    setTimeout(() => setGlosasHighlight(false), 1400);
  };
  const glosaItems = (glosa: Data["glosas"][number]): RowMenuItem[] => {
    const items: RowMenuItem[] = [];
    if (glosa.status === "aberta")
      items.push({ label: "Recorrer", onClick: () => void glosaAct(glosa.id, "appeal") });
    if (glosa.status === "aberta" || glosa.status === "em_recurso")
      items.push({ label: "Decisão", onClick: () => void glosaAct(glosa.id, "resolve") });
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
          <span>A receber</span>
          <strong>{brl(totals().open)}</strong>
        </button>
        <button type="button" class="kpi-badge" onClick={focusGlosas}>
          <span class="dot dot-glosada" aria-hidden="true" />
          <span>Glosado</span>
          <strong>{brl(totals().glossed)}</strong>
        </button>
        <span class="kpi-meta">
          <span>
            Recebido <strong>{brl(totals().received)}</strong>
          </span>
        </span>
      </div>
      <div class="toolbar">
        <Info text="A guia nasce do atendimento com o preço da tabela. Glosa é o corte do convênio: motivo registrado, recurso e decisão acompanhada." />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={() => open("new")}>
          Lançar conta
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Guia</th>
              <th>Paciente</th>
              <th>Convênio</th>
              <th>Vencimento</th>
              <th class="right">Valor</th>
              <th class="right">Recebido</th>
              <th class="right">Saldo</th>
              <th>Situação</th>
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
                    <Show when={bill.balanceCents > 0}>
                      <RowMenu
                        label={`Ações da guia ${bill.guideNumber}`}
                        items={[
                          { label: "Receber", onClick: () => open("receive", bill) },
                          { label: "Glosa", onClick: () => open("glosa", bill) },
                        ]}
                      />
                    </Show>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!visibleBills().length}>
        <p class="empty">{openOnly() ? "Nenhuma guia em aberto." : "Nenhuma guia lançada ainda."}</p>
      </Show>
      <h2
        id="glosas"
        ref={glosasHeading}
        class={glosasHighlight() ? "section-title highlight" : "section-title"}
      >
        Glosas
      </h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Guia</th>
              <th>Motivo</th>
              <th class="right">Valor</th>
              <th>Situação</th>
              <th>Recurso</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={props.data.glosas}>
              {(glosa) => (
                <tr>
                  <td class="num">{glosa.guideNumber}</td>
                  <td>{glosa.reason}</td>
                  <td class="right num">{brl(glosa.amountCents)}</td>
                  <td>
                    <StatusDot
                      status={glosa.status === "revertida" ? "confirmado" : "faltou"}
                      label={
                        {
                          aberta: "Aberta",
                          em_recurso: "Em recurso",
                          revertida: "Revertida",
                          mantida: "Mantida",
                        }[glosa.status] ?? glosa.status
                      }
                    />
                  </td>
                  <td>{glosa.appeal || "—"}</td>
                  <td class="row-actions">
                    <Show when={glosaItems(glosa).length > 0}>
                      <RowMenu label={`Ações da glosa ${glosa.guideNumber}`} items={glosaItems(glosa)} />
                    </Show>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={modal()}>
        <Modal
          heading={
            modal()!.kind === "receive"
              ? "Registrar recebimento"
              : modal()!.kind === "glosa"
                ? "Registrar glosa"
                : modal()!.kind === "new"
                  ? "Lançar conta"
                  : modal()!.kind.startsWith("appeal")
                    ? "Recurso da glosa"
                    : "Decisão da glosa"
          }
          onClose={() => setModal(null)}
        >
          <div class="form-grid">
            <Show when={modal()!.kind === "new"}>
              <Picker
                label="Paciente"
                value={form().patientId}
                onChange={set("patientId")}
                options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
              />
              <Picker
                label="Convênio"
                value={form().insuranceId}
                onChange={set("insuranceId")}
                options={[
                  { value: "", label: "Particular" },
                  ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
                ]}
              />
              <DateField label="Vencimento" value={form().dueDate} onChange={set("dueDate")} />
            </Show>
            <Show when={["receive", "glosa", "new"].includes(modal()!.kind)}>
              <label class="field">
                <span>Valor (R$)</span>
                <input
                  inputMode="decimal"
                  value={form().amount}
                  onInput={(e) => set("amount")(e.currentTarget.value)}
                />
              </label>
            </Show>
            <Show when={modal()!.kind === "glosa"}>
              <label class="field wide">
                <span>Motivo da glosa</span>
                <textarea
                  rows={3}
                  value={form().reason}
                  onInput={(e) => set("reason")(e.currentTarget.value)}
                />
              </label>
            </Show>
            <Show when={modal()!.kind.startsWith("appeal")}>
              <label class="field wide">
                <span>Texto do recurso</span>
                <textarea
                  rows={4}
                  value={form().appeal}
                  onInput={(e) => set("appeal")(e.currentTarget.value)}
                />
              </label>
            </Show>
            <Show when={modal()!.kind.startsWith("resolve")}>
              <Picker
                label="Decisão do convênio"
                value={form().outcome}
                onChange={set("outcome")}
                options={[
                  { value: "revertida", label: "Revertida — volta ao saldo" },
                  { value: "mantida", label: "Mantida — corte definitivo" },
                ]}
              />
            </Show>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setModal(null)}>
              Cancelar
            </button>
            <button
              type="button"
              class="btn primary"
              onClick={() => (modal()!.kind.includes(":") ? saveGlosa() : save())}
            >
              Salvar
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
