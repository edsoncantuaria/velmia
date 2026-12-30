import { createEffect, createSignal, For, on, Show } from "solid-js";
import { api, brl, fmtDay, moneyInput, parseMoney, post, todayLocal } from "./api";
import { DataExport } from "./data-export";
import { Empty } from "./empty";
import { FormActions } from "./form-actions";
import { NewButton } from "./new-button";
import { Tabs } from "./tabs";
import { locale, tr } from "./lang";
import { statusLabel } from "./status";
import type { Charge, Notify, Plan } from "./types";
import { Avatar, ConfirmModal, DateField, Info, Modal, Picker, StatusDot, useBusy } from "./ui";
import { LoadState } from "./load-state";
import { MoneyField } from "./masked-input";

interface ReportData {
  from: string;
  to: string;
  byProfessional: {
    professionalName: string;
    professionalPhoto: string;
    specialty: string;
    total: number;
    attended: number;
    noShows: number;
    cancelled: number;
  }[];
  totals: { total: number; attended: number; noShows: number };
  billedCents: number;
  receivedCents: number;
  glossedCents: number;
  openCents: number;
  byInsurer: {
    insuranceName: string;
    bills: number;
    billedCents: number;
    glossedCents: number;
    openCents: number;
  }[];
}
export function Report(props: { notify: Notify }) {
  const first = todayLocal().slice(0, 8) + "01";
  const [from, setFrom] = createSignal(first);
  const [to, setTo] = createSignal(todayLocal());
  const [report, setReport] = createSignal<ReportData | null>(null);
  const [tab, setTab] = createSignal<"professional" | "insurer" | "export">("professional");
  const [onlyNoShows, setOnlyNoShows] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  const [failure, setFailure] = createSignal("");
  let latest = 0;
  const load = async () => {
    const ticket = ++latest;
    setFailure("");
    if (from() > to()) {
      setReport(null);
      setLoading(false);
      setFailure(
        tr(
          "A data inicial precisa ser anterior ou igual à final.",
          "The start date must be on or before the end date.",
          "La fecha inicial debe ser anterior o igual a la final.",
        ),
      );
      return;
    }
    setLoading(true);
    try {
      const next = await api<ReportData>(`/api/report?from=${from()}&to=${to()}`);
      if (ticket === latest) setReport(next);
    } catch (e) {
      if (ticket !== latest) return;
      setReport(null);
      setFailure((e as Error).message);
      props.notify((e as Error).message, true);
    }
    if (ticket === latest) setLoading(false);
  };
  // As datas na tela são sempre as do relatório mostrado.
  createEffect(on([from, to], () => void load()));
  const visibleRows = () =>
    (report()?.byProfessional ?? []).filter((row) => !onlyNoShows() || row.noShows > 0);
  const attendance = (row: ReportData["byProfessional"][number]) => {
    const base = row.attended + row.noShows;
    return base ? (row.attended / base) * 100 : 0;
  };
  const averageAttendance = () => {
    const r = report();
    if (!r) return 0;
    const base = r.totals.attended + r.totals.noShows;
    return base ? (r.totals.attended / base) * 100 : 0;
  };
  const barLabel = (row: ReportData["byProfessional"][number]) =>
    `${row.professionalName}: ${row.attended} ${tr("de", "of", "de")} ${row.attended + row.noShows} ${tr("consultas", "visits", "consultas")}`;
  const pct = (value: number) => `${value.toFixed(0).replace(".", ",")}%`;
  return (
    <section>
      <Tabs
        label={tr("Relatório", "Report", "Informe")}
        items={[
          { key: "professional", label: tr("Por profissional", "By professional", "Por profesional") },
          { key: "insurer", label: tr("Por convênio", "By insurer", "Por convenio") },
          { key: "export", label: tr("Exportar dados", "Export data", "Exportar datos") },
        ]}
        active={tab()}
        onChange={setTab}
      >
        <Show when={tab() !== "export"}>
          <div class="toolbar">
            <DateField label={tr("De", "From", "Desde")} value={from()} onChange={setFrom} />
            <DateField label={tr("Até", "To", "Hasta")} value={to()} onChange={setTo} />
            <button type="button" class="btn primary" disabled={loading()} onClick={load}>
              {tr("Ver período", "View period", "Ver período")}
            </button>
          </div>
          <Show when={loading() || failure()}>
            <LoadState error={failure()} onRetry={load} />
          </Show>
        </Show>
        <Show when={tab() === "professional" && report()}>
          <div class="insights" aria-busy={loading()}>
            <div class="hero-pair">
              <div class="hero-num">
                <span>{tr("Consultas realizadas", "Visits completed", "Consultas realizadas")}</span>
                <strong class="num">{report()!.totals.attended}</strong>
                <small>
                  {pct(averageAttendance())} {tr("de comparecimento", "attendance", "de asistencia")} (
                  {report()!.totals.attended}/{report()!.totals.attended + report()!.totals.noShows})
                </small>
              </div>
              <div class="hero-num">
                <span>{tr("Recebido no período", "Received in period", "Cobrado en el período")}</span>
                <strong class="num">{brl(report()!.receivedCents)}</strong>
                <small>
                  {tr("Faturado", "Billed", "Facturado")} {brl(report()!.billedCents)} ·{" "}
                  {tr("A receber", "Receivable", "Por cobrar")} {brl(report()!.openCents)}
                </small>
              </div>
            </div>
            <div
              class="insights-chart"
              aria-label={tr(
                "Comparecimento por profissional",
                "Attendance by professional",
                "Asistencia por profesional",
              )}
            >
              <div class="insights-head">
                <h2>
                  {tr(
                    "Comparecimento por profissional",
                    "Attendance by professional",
                    "Asistencia por profesional",
                  )}
                </h2>
                <span class="num">
                  {tr("Média do período", "Period average", "Promedio del período")}{" "}
                  {pct(averageAttendance())}
                </span>
              </div>
              <div class="bars">
                <div class="benchmark" style={{ bottom: `${averageAttendance()}%` }} aria-hidden="true" />
                <For each={report()!.byProfessional}>
                  {(row) => (
                    <div class="bar-col">
                      <span class="bar-label num">
                        {pct(attendance(row))}{" "}
                        <small>
                          ({row.attended}/{row.attended + row.noShows})
                        </small>
                      </span>
                      <div
                        class={`bar${attendance(row) < averageAttendance() ? " below" : ""}`}
                        style={{ height: `${Math.max(attendance(row), 2)}%` }}
                        tabindex="0"
                        role="img"
                        data-tip={barLabel(row)}
                        aria-label={barLabel(row)}
                      />
                      <span class="bar-name">{row.professionalName}</span>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>
          <div class="kpi-bar">
            <button
              type="button"
              class={onlyNoShows() ? "kpi-badge active" : "kpi-badge"}
              aria-pressed={onlyNoShows()}
              onClick={() => setOnlyNoShows(!onlyNoShows())}
            >
              <span class="dot dot-faltou" aria-hidden="true" />
              <span>{tr("Faltas", "No-shows", "Inasistencias")}</span>
              <strong>{report()!.totals.noShows}</strong>
            </button>
            <span class="kpi-meta">
              <span>
                {tr("Faturado", "Billed", "Facturado")} <strong>{brl(report()!.billedCents)}</strong>
              </span>
              <span>
                {tr("Recebido", "Received", "Recibido")} <strong>{brl(report()!.receivedCents)}</strong>
              </span>
              <span>
                {tr("A receber", "Receivable", "Por cobrar")} <strong>{brl(report()!.openCents)}</strong>
              </span>
            </span>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>{tr("Profissional", "Professional", "Profesional")}</th>
                  <th class="right">{tr("Total", "Total", "Total")}</th>
                  <th class="right">{tr("Atendidos", "Seen", "Atendidos")}</th>
                  <th class="right">{tr("Faltas", "No-shows", "Inasistencias")}</th>
                  <th class="right">{tr("Cancelados", "Canceled", "Cancelados")}</th>
                  <th class="right">{tr("Falta %", "No-show %", "Inasist. %")}</th>
                </tr>
              </thead>
              <tbody>
                <For each={visibleRows()}>
                  {(row) => (
                    <tr>
                      <td>
                        <span class="person">
                          <Avatar photo={row.professionalPhoto} name={row.professionalName} />
                          <span>
                            {row.professionalName}
                            <small>{row.specialty}</small>
                          </span>
                        </span>
                      </td>
                      <td class="right num">{row.total}</td>
                      <td class="right num">{row.attended}</td>
                      <td class="right num">{row.noShows}</td>
                      <td class="right num">{row.cancelled}</td>
                      <td class="right num">
                        {((row.total ? row.noShows / row.total : 0) * 100).toLocaleString(locale(), {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                        %
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
          <Show when={!visibleRows().length}>
            <p class="empty">
              {onlyNoShows()
                ? tr(
                    "Nenhuma falta no período.",
                    "No no-shows in the period.",
                    "Ninguna inasistencia en el período.",
                  )
                : tr(
                    "Nenhum atendimento no período.",
                    "No visits in the period.",
                    "Ninguna atención en el período.",
                  )}
            </p>
          </Show>
        </Show>
        <Show when={tab() === "insurer" && report()}>
          <Show
            when={report()!.byInsurer.length}
            fallback={
              <p class="empty">
                {tr("Nenhuma guia no período.", "No claims in the period.", "Ninguna guía en el período.")}
              </p>
            }
          >
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{tr("Convênio", "Insurer", "Convenio")}</th>
                    <th class="right">{tr("Guias", "Claims", "Guías")}</th>
                    <th class="right">{tr("Faturado", "Billed", "Facturado")}</th>
                    <th class="right">{tr("Glosado", "Denied", "Glosado")}</th>
                    <th class="right">{tr("A receber", "Receivable", "Por cobrar")}</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={report()!.byInsurer}>
                    {(row) => (
                      <tr>
                        <td>{row.insuranceName}</td>
                        <td class="right num">{row.bills}</td>
                        <td class="right num">{brl(row.billedCents)}</td>
                        <td class="right num">{brl(row.glossedCents)}</td>
                        <td class="right num">{brl(row.openCents)}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Show>
        </Show>
        <Show when={tab() === "export"}>
          <DataExport notify={props.notify} />
        </Show>
      </Tabs>
    </section>
  );
}

interface BillingData {
  plan: string;
  plans: Plan[];
  usage: { professionals: number; patients: number };
  charges: Charge[];
  providers: { pix: boolean; stripe: boolean; mercadopago: boolean };
}
const chargeDot: Record<string, string> = { paid: "confirmado", pending: "agendado", canceled: "cancelado" };
export function PlanView(props: { notify: Notify; reloadMe: () => Promise<void> }) {
  const [data, setData] = createSignal<BillingData | null>(null);
  const [form, setForm] = createSignal({
    plan: "clinica",
    provider: "pix",
    amount: "",
    installments: "1",
  });
  const [failure, setFailure] = createSignal("");
  const [tab, setTab] = createSignal<"plan" | "charges">("plan");
  const [charging, setCharging] = createSignal(false);
  const load = async () => {
    setFailure("");
    try {
      const next = await api<BillingData>("/api/billing");
      setData(next);
      const plan = next.plans.find((p) => p.key === form().plan) ?? next.plans[1];
      // Recarregar não sobrescreve o valor parcial já digitado.
      if (!form().amount) setForm({ ...form(), amount: moneyInput(plan.priceCents) });
    } catch (e) {
      if (!data()) setFailure((e as Error).message);
      props.notify((e as Error).message, true);
    }
  };
  void load();
  const [busy, guard] = useBusy();
  const choosePlan = (key: string) => {
    const plan = data()!.plans.find((p) => p.key === key);
    setForm({ ...form(), plan: key, amount: plan ? moneyInput(plan.priceCents) : form().amount });
  };
  const startCharge = (key: string) => {
    choosePlan(key);
    setCharging(true);
  };
  const checkout = guard(async () => {
    try {
      const result = await post<{ charge: Charge }>("/api/billing/checkout", {
        plan: form().plan,
        provider: form().provider,
        amountCents: parseMoney(form().amount),
        installments: Number(form().installments),
      });
      const blocked = result.charge.checkoutUrl && !window.open(result.charge.checkoutUrl, "_blank");
      props.notify(
        blocked
          ? tr(
              "Cobrança criada, mas o navegador bloqueou a nova janela. Use Abrir checkout na lista.",
              "Charge created, but the browser blocked the new window. Use Open checkout in the list.",
              "Cobro creado, pero el navegador bloqueó la ventana. Use Abrir checkout en la lista.",
            )
          : result.charge.pixCode
            ? tr(
                "Cobrança Pix gerada. Copie o código e confirme o pagamento abaixo.",
                "Pix charge created. Copy the code and confirm the payment below.",
                "Cobro Pix generado. Copie el código y confirme el pago abajo.",
              )
            : tr(
                "Cobrança criada no provedor.",
                "Charge created with the provider.",
                "Cobro creado en el proveedor.",
              ),
        blocked ? "warn" : false,
      );
      setCharging(false);
      await load();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  const [cancelCharge, setCancelCharge] = createSignal<Charge | null>(null);
  const cancelPending = async () => {
    const charge = cancelCharge();
    if (!charge) return;
    try {
      await post(`/api/billing/charges/${charge.id}/cancel`, {});
      props.notify(tr("Cobrança cancelada.", "Charge canceled.", "Cobro cancelado."));
    } catch (e) {
      props.notify((e as Error).message, true);
    }
    setCancelCharge(null);
    await load();
  };
  const copyPix = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      props.notify(tr("Código Pix copiado.", "Pix code copied.", "Código Pix copiado."));
    } catch {
      props.notify(
        tr(
          "Não foi possível copiar o código Pix. Libere o acesso à área de transferência.",
          "Could not copy the Pix code. Allow clipboard access.",
          "No se pudo copiar el código Pix. Permita el acceso al portapapeles.",
        ),
        true,
      );
    }
  };
  const confirmPix = (chargeId: string) =>
    guard(async () => {
      try {
        await post(`/api/billing/charges/${chargeId}/confirm-pix`, {});
        props.notify(tr("Plano atualizado.", "Plan updated.", "Plan actualizado."));
        await load();
        await props.reloadMe();
      } catch (e) {
        props.notify((e as Error).message, true);
      }
    })();
  return (
    <section>
      <Show when={data()} fallback={<LoadState error={failure()} onRetry={load} />}>
        <Tabs
          label={tr("Plano e cobrança", "Plan and billing", "Plan y cobros")}
          items={[
            { key: "plan", label: tr("Meu plano", "My plan", "Mi plan") },
            { key: "charges", label: tr("Cobranças", "Charges", "Cobros") },
          ]}
          active={tab()}
          onChange={setTab}
        >
          <Show when={tab() === "plan"}>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{tr("Plano", "Plan", "Plan")}</th>
                    <th class="right">{tr("Por mês", "Per month", "Por mes")}</th>
                    <th class="right">{tr("Profissionais", "Professionals", "Profesionales")}</th>
                    <th class="right">{tr("Pacientes", "Patients", "Pacientes")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <For each={data()!.plans}>
                    {(plan) => (
                      <tr class={plan.key === data()!.plan ? "current-row" : ""}>
                        <td>
                          {plan.name}
                          {plan.key === data()!.plan ? ` · ${tr("atual", "current", "actual")}` : ""}
                        </td>
                        <td class="right num">{brl(plan.priceCents)}</td>
                        <td class="right num">
                          {plan.key === data()!.plan ? `${data()!.usage.professionals} / ` : ""}
                          {plan.maxProfessionals}
                        </td>
                        <td class="right num">
                          {plan.key === data()!.plan ? `${data()!.usage.patients} / ` : ""}
                          {plan.maxPatients}
                        </td>
                        <td class="row-actions">
                          <button type="button" class="link" onClick={() => startCharge(plan.key)}>
                            {plan.key === data()!.plan
                              ? tr("Pagar", "Pay", "Pagar")
                              : tr("Trocar para este", "Switch to this", "Cambiar a este")}
                          </button>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Show>
          <Show when={tab() === "charges"}>
            <div class="toolbar section-bar">
              <Info
                text={tr(
                  "Pagamento parcial: uma parte agora e o resto depois, em 1 a 12 vezes. Sem provedor configurado, o sistema avisa o que falta em vez de fingir a cobrança.",
                  "Partial payment: part now and the rest later, in 1 to 12 installments. Without a configured provider, the system says what is missing instead of faking the charge.",
                  "Pago parcial: una parte ahora y el resto después, en 1 a 12 cuotas. Sin proveedor configurado, el sistema avisa qué falta en vez de fingir el cobro.",
                )}
              />
              <span class="spacer" />
              <NewButton
                label={tr("Nova cobrança", "New charge", "Nuevo cobro")}
                onClick={() => setCharging(true)}
              />
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{tr("Data", "Date", "Fecha")}</th>
                    <th>{tr("Provedor", "Provider", "Proveedor")}</th>
                    <th class="right">{tr("Valor", "Amount", "Valor")}</th>
                    <th>{tr("Parcelas", "Installments", "Cuotas")}</th>
                    <th>{tr("Situação", "Status", "Situación")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <For each={data()!.charges}>
                    {(charge) => (
                      <tr>
                        <td class="num">{fmtDay(charge.createdAt)}</td>
                        <td>{charge.provider}</td>
                        <td class="right num">{brl(charge.amountCents)}</td>
                        <td class="num">{charge.installments}x</td>
                        <td>
                          <StatusDot
                            status={chargeDot[charge.status] ?? "agendado"}
                            label={statusLabel[charge.status]}
                          />
                        </td>
                        <td class="row-actions">
                          <Show when={charge.pixCode && charge.status === "pending"}>
                            <button type="button" class="link" onClick={() => void copyPix(charge.pixCode)}>
                              {tr("Copiar Pix", "Copy Pix", "Copiar Pix")}
                            </button>
                            <button
                              type="button"
                              class="link"
                              disabled={busy()}
                              onClick={() => confirmPix(charge.id)}
                            >
                              {tr("Confirmar pagamento", "Confirm payment", "Confirmar pago")}
                            </button>
                          </Show>
                          <Show when={charge.checkoutUrl && charge.status === "pending"}>
                            <a class="link" href={charge.checkoutUrl} target="_blank" rel="noreferrer">
                              {tr("Abrir checkout", "Open checkout", "Abrir checkout")}
                            </a>
                          </Show>
                          <Show when={charge.status === "pending"}>
                            <button type="button" class="link danger" onClick={() => setCancelCharge(charge)}>
                              {tr("Cancelar cobrança", "Cancel charge", "Cancelar cobro")}
                            </button>
                          </Show>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
            <Show when={!data()!.charges.length}>
              <Empty
                text={tr(
                  "Nenhuma cobrança gerada ainda.",
                  "No charges created yet.",
                  "Aún no hay cobros generados.",
                )}
                action={tr("Gerar a primeira cobrança", "Create the first charge", "Generar el primer cobro")}
                onAction={() => setCharging(true)}
              />
            </Show>
          </Show>
        </Tabs>
        <Show when={charging()}>
          <Modal
            heading={tr("Nova cobrança", "New charge", "Nuevo cobro")}
            onClose={() => setCharging(false)}
          >
            <div class="form-grid">
              <Picker
                label={tr("Plano", "Plan", "Plan")}
                value={form().plan}
                onChange={choosePlan}
                options={data()!.plans.map((p) => ({
                  value: p.key,
                  label: `${p.name} · ${brl(p.priceCents)}`,
                }))}
              />
              <Picker
                label={tr("Forma de pagamento", "Payment method", "Forma de pago")}
                value={form().provider}
                onChange={(v) => setForm({ ...form(), provider: v })}
                options={[
                  {
                    value: "pix",
                    label: `Pix${data()!.providers.pix ? "" : ` (${tr("não configurado", "not configured", "no configurado")})`}`,
                  },
                  {
                    value: "mercadopago",
                    label: `Mercado Pago${data()!.providers.mercadopago ? "" : ` (${tr("não configurado", "not configured", "no configurado")})`}`,
                  },
                  {
                    value: "stripe",
                    label: `Stripe${data()!.providers.stripe ? "" : ` (${tr("não configurado", "not configured", "no configurado")})`}`,
                  },
                ]}
              />
              <MoneyField
                label={tr("Valor a pagar agora (R$)", "Amount to pay now (R$)", "Valor a pagar ahora (R$)")}
                value={form().amount}
                onChange={(amount) => setForm({ ...form(), amount })}
              />
              <Picker
                label={tr("Parcelas", "Installments", "Cuotas")}
                value={form().installments}
                onChange={(v) => setForm({ ...form(), installments: v })}
                options={Array.from({ length: 12 }, (_, i) => ({
                  value: String(i + 1),
                  label: `${i + 1}x`,
                }))}
              />
            </div>
            <FormActions
              saving={busy()}
              onCancel={() => setCharging(false)}
              onSave={checkout}
              saveLabel={tr("Gerar cobrança", "Create charge", "Generar cobro")}
            />
          </Modal>
        </Show>
      </Show>
      <Show when={cancelCharge()}>
        <ConfirmModal
          heading={tr("Cancelar cobrança", "Cancel charge", "Cancelar cobro")}
          message={tr(
            "A cobrança deixa de valer e não pode mais ser paga nem confirmada. Dá para gerar outra em seguida.",
            "The charge stops being valid and can no longer be paid or confirmed. A new one can be created right after.",
            "El cobro deja de valer y ya no se puede pagar ni confirmar. Se puede generar otro enseguida.",
          )}
          confirmLabel={tr("Cancelar cobrança", "Cancel charge", "Cancelar cobro")}
          danger
          onConfirm={cancelPending}
          onClose={() => setCancelCharge(null)}
        />
      </Show>
    </section>
  );
}
