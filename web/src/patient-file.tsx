import { createSignal, For, onMount, Show } from "solid-js";
import { api, brl, fmtDay, todayLocal } from "./api";
import { tr } from "./lang";
import { LoadState } from "./load-state";
import { showCpf, showPhone, telHref } from "./masks";
import { ageOf } from "./options";
import { statusLabel } from "./status";
import { Tabs } from "./tabs";
import type { Appointment, Bill, ClinicalRecord, Patient } from "./types";
import { Avatar, Modal, StatusDot } from "./ui";

interface History {
  appointments: Appointment[];
  records: ClinicalRecord[];
  bills: Bill[];
}

/** Ficha do paciente: cadastro, consultas, evoluções e guias num lugar só. */
export function PatientFile(props: {
  patient: Patient;
  onClose: () => void;
  onEdit?: () => void;
  onBook?: () => void;
  onAddNote?: () => void;
}) {
  const [history, setHistory] = createSignal<History | null>(null);
  const [failure, setFailure] = createSignal("");
  const [tab, setTab] = createSignal<"visits" | "notes" | "claims">("visits");
  const load = async () => {
    setFailure("");
    try {
      setHistory(await api<History>(`/api/patients/${props.patient.id}/history`));
    } catch (e) {
      setFailure((e as Error).message);
    }
  };
  onMount(load);
  const p = () => props.patient;
  const age = () => ageOf(p().birthDate, todayLocal());
  const balance = () => history()?.bills.reduce((sum, b) => sum + b.balanceCents, 0) ?? 0;
  return (
    <Modal heading={tr("Ficha do paciente", "Patient file", "Ficha del paciente")} onClose={props.onClose}>
      <div class="file-head">
        <span class="person">
          <Avatar photo={p().photo} name={p().name} />
          <span>
            {p().name}
            <small>
              {[
                age() === null ? "" : `${age()} ${tr("anos", "years", "años")}`,
                p().insuranceName,
                p().insuranceCard,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </span>
        </span>
        <p class="muted">
          <Show when={p().phone}>
            <a class="tel" href={telHref(p().phone)}>
              {showPhone(p().phone)}
            </a>{" "}
          </Show>
          {[p().email, showCpf(p().document), p().birthDate ? fmtDay(p().birthDate) : ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <Show when={p().notes}>
          <p>{p().notes}</p>
        </Show>
      </div>
      <Show when={history()} fallback={<LoadState error={failure()} onRetry={load} />}>
        {(h) => (
          <div class="file-body">
            <Tabs
              label={tr("Histórico do paciente", "Patient history", "Historial del paciente")}
              items={[
                {
                  key: "visits",
                  label: `${tr("Consultas", "Visits", "Consultas")} · ${h().appointments.length}`,
                },
                {
                  key: "notes",
                  label: `${tr("Evoluções", "Clinical notes", "Evoluciones")} · ${h().records.length}`,
                },
                { key: "claims", label: `${tr("Guias", "Claims", "Guías")} · ${h().bills.length}` },
              ]}
              active={tab()}
              onChange={setTab}
            >
              <Show when={tab() === "visits"}>
                <ul class="file-list">
                  <For each={h().appointments}>
                    {(a) => (
                      <li>
                        <span class="num">
                          {fmtDay(a.startsAt)} {a.startsAt.slice(11)}
                        </span>
                        <span>{[a.procedureName, a.professionalName].filter(Boolean).join(" · ")}</span>
                        <StatusDot status={a.status} label={statusLabel[a.status]} />
                      </li>
                    )}
                  </For>
                </ul>
                <Show when={!h().appointments.length}>
                  <p class="muted">{tr("Nenhuma consulta.", "No visits.", "Ninguna consulta.")}</p>
                </Show>
              </Show>
              <Show when={tab() === "notes"}>
                <For each={h().records}>
                  {(r) => (
                    <article class="record">
                      <small class="muted">
                        {[fmtDay(r.createdAt), r.professionalName, r.attachmentName]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      <p>{r.evolution}</p>
                    </article>
                  )}
                </For>
                <Show when={!h().records.length}>
                  <p class="muted">{tr("Nenhuma evolução.", "No notes.", "Ninguna evolución.")}</p>
                </Show>
              </Show>
              <Show when={tab() === "claims"}>
                <p class="muted">
                  {tr("Saldo", "Balance", "Saldo")} {brl(balance())}
                </p>
                <ul class="file-list">
                  <For each={h().bills}>
                    {(b) => (
                      <li>
                        <span class="num">{b.guideNumber}</span>
                        <span class="num">{brl(b.amountCents)}</span>
                        <StatusDot status={b.status} label={statusLabel[b.status]} />
                      </li>
                    )}
                  </For>
                </ul>
                <Show when={!h().bills.length}>
                  <p class="muted">{tr("Nenhuma guia.", "No claims.", "Ninguna guía.")}</p>
                </Show>
              </Show>
            </Tabs>
          </div>
        )}
      </Show>
      <div class="modal-actions">
        <Show when={props.onEdit}>
          <button type="button" class="btn ghost" onClick={() => props.onEdit!()}>
            {tr("Editar cadastro", "Edit details", "Editar datos")}
          </button>
        </Show>
        <span class="spacer" />
        <Show when={props.onAddNote}>
          <button type="button" class="btn outline" onClick={() => props.onAddNote!()}>
            {tr("Registrar evolução", "Add note", "Registrar evolución")}
          </button>
        </Show>
        <Show when={props.onBook && !p().archivedAt}>
          <button type="button" class="btn primary" onClick={() => props.onBook!()}>
            {tr("Agendar consulta", "Book visit", "Agendar consulta")}
          </button>
        </Show>
      </div>
    </Modal>
  );
}
