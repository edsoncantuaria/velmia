import { createSignal, For, Show } from "solid-js";
import { api, brl, fmtDay, moneyInput, parseMoney, post, todayLocal } from "./api";
import type { Charge, Notify, Plan } from "./types";
import { Avatar, DateField, Info, Picker, StatusDot } from "./ui";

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
}
export function Report(props: { notify: Notify }) {
  const first = todayLocal().slice(0, 8) + "01";
  const [from, setFrom] = createSignal(first);
  const [to, setTo] = createSignal(todayLocal());
  const [report, setReport] = createSignal<ReportData | null>(null);
  const [onlyNoShows, setOnlyNoShows] = createSignal(false);
  const load = async () => {
    try {
      setReport(await api<ReportData>(`/api/report?from=${from()}&to=${to()}`));
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  void load();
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
  const pct = (value: number) => `${value.toFixed(0).replace(".", ",")}%`;
  return (
    <section>
      <div class="toolbar">
        <DateField label="De" value={from()} onChange={setFrom} />
        <DateField label="Até" value={to()} onChange={setTo} />
        <button type="button" class="btn primary" onClick={load}>
          Ver período
        </button>
      </div>
      <Show when={report()}>
        <div class="insights">
          <div class="hero-pair">
            <div class="hero-num">
              <span>Consultas realizadas</span>
              <strong class="num">{report()!.totals.attended}</strong>
              <small>
                {pct(averageAttendance())} de comparecimento ({report()!.totals.attended}/
                {report()!.totals.attended + report()!.totals.noShows})
              </small>
            </div>
            <div class="hero-num">
              <span>Recebido no período</span>
              <strong class="num">{brl(report()!.receivedCents)}</strong>
              <small>
                Faturado {brl(report()!.billedCents)} · A receber {brl(report()!.openCents)}
              </small>
            </div>
          </div>
          <div class="insights-chart" aria-label="Comparecimento por profissional">
            <div class="insights-head">
              <h2>Comparecimento por profissional</h2>
              <span class="num">Média do período {pct(averageAttendance())}</span>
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
                      title={`${row.professionalName}: ${row.attended} de ${row.attended + row.noShows} consultas`}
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
            <span>Faltas</span>
            <strong>{report()!.totals.noShows}</strong>
          </button>
          <span class="kpi-meta">
            <span>
              Faturado <strong>{brl(report()!.billedCents)}</strong>
            </span>
            <span>
              Recebido <strong>{brl(report()!.receivedCents)}</strong>
            </span>
            <span>
              A receber <strong>{brl(report()!.openCents)}</strong>
            </span>
          </span>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Profissional</th>
                <th class="right">Total</th>
                <th class="right">Atendidos</th>
                <th class="right">Faltas</th>
                <th class="right">Cancelados</th>
                <th class="right">Falta %</th>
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
                      {row.total ? ((row.noShows / row.total) * 100).toFixed(1).replace(".", ",") : "0,0"}%
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <Show when={!visibleRows().length}>
          <p class="empty">
            {onlyNoShows() ? "Nenhuma falta no período." : "Nenhum atendimento no período."}
          </p>
        </Show>
      </Show>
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
export function PlanView(props: { notify: Notify; reloadMe: () => Promise<void> }) {
  const [data, setData] = createSignal<BillingData | null>(null);
  const [form, setForm] = createSignal({
    plan: "clinica",
    provider: "pix",
    amount: "",
    installments: "1",
  });
  const load = async () => {
    try {
      const next = await api<BillingData>("/api/billing");
      setData(next);
      const plan = next.plans.find((p) => p.key === form().plan) ?? next.plans[1];
      setForm({ ...form(), amount: moneyInput(plan.priceCents) });
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  void load();
  const checkout = async () => {
    try {
      const result = await post<{ charge: Charge }>("/api/billing/checkout", {
        plan: form().plan,
        provider: form().provider,
        amountCents: parseMoney(form().amount),
        installments: Number(form().installments),
      });
      if (result.charge.checkoutUrl) window.open(result.charge.checkoutUrl, "_blank");
      props.notify(
        result.charge.pixCode
          ? "Cobrança Pix gerada. Copie o código e confirme o pagamento abaixo."
          : "Cobrança criada no provedor.",
      );
      await load();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const confirmPix = async (chargeId: string) => {
    try {
      await post(`/api/billing/charges/${chargeId}/confirm-pix`, {});
      props.notify("Plano atualizado.");
      await load();
      await props.reloadMe();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  return (
    <section>
      <Show when={data()}>
        <div class="summary-strip">
          <div>
            <span>Plano atual</span>
            <strong>{data()!.plans.find((p) => p.key === data()!.plan)?.name}</strong>
          </div>
          <div>
            <span>Profissionais ativos</span>
            <strong>{data()!.usage.professionals}</strong>
          </div>
          <div>
            <span>Pacientes</span>
            <strong>{data()!.usage.patients}</strong>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Plano</th>
                <th class="right">Por mês</th>
                <th class="right">Profissionais</th>
                <th class="right">Pacientes</th>
              </tr>
            </thead>
            <tbody>
              <For each={data()!.plans}>
                {(plan) => (
                  <tr class={plan.key === data()!.plan ? "current-row" : ""}>
                    <td>
                      {plan.name}
                      {plan.key === data()!.plan ? " · atual" : ""}
                    </td>
                    <td class="right num">{brl(plan.priceCents)}</td>
                    <td class="right num">{plan.maxProfessionals}</td>
                    <td class="right num">{plan.maxPatients}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <h2 class="section-title">
          Pagar plano
          <Info text="Pagamento parcial: uma parte agora e o resto depois, em 1 a 12 vezes. Sem provedor configurado, o sistema avisa o que falta em vez de fingir a cobrança." />
        </h2>
        <div class="toolbar">
          <Picker
            label="Plano"
            value={form().plan}
            onChange={(v) => {
              const plan = data()!.plans.find((p) => p.key === v);
              setForm({
                ...form(),
                plan: v,
                amount: plan ? moneyInput(plan.priceCents) : form().amount,
              });
            }}
            options={data()!.plans.map((p) => ({
              value: p.key,
              label: `${p.name} · ${brl(p.priceCents)}`,
            }))}
          />
          <Picker
            label="Forma de pagamento"
            value={form().provider}
            onChange={(v) => setForm({ ...form(), provider: v })}
            options={[
              {
                value: "pix",
                label: `Pix${data()!.providers.pix ? "" : " (não configurado)"}`,
              },
              {
                value: "mercadopago",
                label: `Mercado Pago${data()!.providers.mercadopago ? "" : " (não configurado)"}`,
              },
              {
                value: "stripe",
                label: `Stripe${data()!.providers.stripe ? "" : " (não configurado)"}`,
              },
            ]}
          />
          <label class="field">
            <span>Valor a pagar agora (R$)</span>
            <input
              inputMode="decimal"
              value={form().amount}
              onInput={(e) => setForm({ ...form(), amount: e.currentTarget.value })}
            />
          </label>
          <Picker
            label="Parcelas"
            value={form().installments}
            onChange={(v) => setForm({ ...form(), installments: v })}
            options={Array.from({ length: 12 }, (_, i) => ({
              value: String(i + 1),
              label: `${i + 1}x`,
            }))}
          />
          <button type="button" class="btn primary" onClick={checkout}>
            Gerar cobrança
          </button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Provedor</th>
                <th class="right">Valor</th>
                <th>Parcelas</th>
                <th>Situação</th>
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
                        status={charge.status === "paid" ? "confirmado" : "agendado"}
                        label={charge.status === "paid" ? "Paga" : "Aguardando"}
                      />
                    </td>
                    <td class="row-actions">
                      <Show when={charge.pixCode && charge.status !== "paid"}>
                        <button
                          type="button"
                          class="link"
                          onClick={() => {
                            void navigator.clipboard.writeText(charge.pixCode);
                            props.notify("Código Pix copiado.");
                          }}
                        >
                          Copiar Pix
                        </button>
                        <button type="button" class="link" onClick={() => confirmPix(charge.id)}>
                          Confirmar pagamento
                        </button>
                      </Show>
                      <Show when={charge.checkoutUrl && charge.status !== "paid"}>
                        <a class="link" href={charge.checkoutUrl} target="_blank" rel="noreferrer">
                          Abrir checkout
                        </a>
                      </Show>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>
    </section>
  );
}
