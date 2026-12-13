import { createSignal, For, Show } from "solid-js";
import { api, brl, fmtDay, parseMoney, post, put } from "./api";
import type { Data, Notify } from "./types";
import { Avatar, Info, Modal, Picker } from "./ui";

export function Records(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [patientId, setPatientId] = createSignal("");
  const [open, setOpen] = createSignal(false);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const start = () => {
    setForm({
      patientId: patientId() || props.data.patients[0]?.id || "",
      professionalId: props.data.professionals[0]?.id ?? "",
      appointmentId: "",
      evolution: "",
      proceduresDone: "",
      attachmentName: "",
      attachmentData: "",
    });
    setOpen(true);
  };
  const attach = (file: File | undefined) => {
    if (!file) return;
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      props.notify("Eu aceito anexo em PDF, PNG, JPEG ou WebP.", true);
      return;
    }
    if (file.size > 2_000_000) {
      props.notify("Meu anexo precisa ter no máximo 2 MB.", true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setForm({
        ...form(),
        attachmentName: file.name,
        attachmentData: String(reader.result),
      });
    reader.readAsDataURL(file);
  };
  let fileInput: HTMLInputElement | undefined;
  const save = async () => {
    try {
      await post("/api/records", form());
      setOpen(false);
      props.notify("Evolução registrada no prontuário.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const download = async (recordId: string) => {
    try {
      const data = await api<{ name: string; data: string }>(`/api/records/${recordId}/attachment`);
      const link = document.createElement("a");
      link.href = data.data;
      link.download = data.name;
      link.click();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const filtered = () => props.data.records.filter((r) => !patientId() || r.patientId === patientId());
  return (
    <section>
      <div class="toolbar">
        <Picker
          label="Paciente do prontuário"
          value={patientId()}
          onChange={setPatientId}
          options={[
            { value: "", label: "Todos os meus pacientes" },
            ...props.data.patients.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Info text="Cada evolução fica ligada ao paciente, ao profissional e, quando eu escolho, à consulta do dia." />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={start}>
          Eu registro uma evolução
        </button>
      </div>
      <div class="record-list">
        <For each={filtered()}>
          {(record) => (
            <article class="record">
              <header>
                <span class="person">
                  <Avatar photo={record.patientPhoto} name={record.patientName} />
                  <span>
                    {record.patientName}
                    <small>
                      {record.professionalName} · {fmtDay(record.createdAt)}
                    </small>
                  </span>
                </span>
                <Show when={record.attachmentName}>
                  <button type="button" class="link" onClick={() => download(record.id)}>
                    Anexo: {record.attachmentName}
                  </button>
                </Show>
              </header>
              <p>{record.evolution}</p>
              <Show when={record.proceduresDone}>
                <p class="muted">Procedimentos: {record.proceduresDone}</p>
              </Show>
            </article>
          )}
        </For>
        <Show when={!filtered().length}>
          <p class="empty">Nenhuma evolução registrada ainda.</p>
        </Show>
      </div>
      <Show when={open()}>
        <Modal heading="Eu registro uma evolução" onClose={() => setOpen(false)}>
          <div class="form-grid">
            <Picker
              label="Paciente"
              value={form().patientId}
              onChange={set("patientId")}
              options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Picker
              label="Profissional"
              value={form().professionalId}
              onChange={set("professionalId")}
              options={props.data.professionals.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
            />
            <Picker
              label="Consulta ligada"
              value={form().appointmentId}
              onChange={set("appointmentId")}
              options={[
                { value: "", label: "Sem consulta ligada" },
                ...props.data.appointments
                  .filter((a) => a.patientId === form().patientId)
                  .map((a) => ({
                    value: a.id,
                    label: `${fmtDay(a.startsAt)} ${a.startsAt.slice(11)} · ${a.professionalName}`,
                  })),
              ]}
            />
            <label class="field wide">
              <span>Minha evolução</span>
              <textarea
                rows={5}
                value={form().evolution}
                onInput={(e) => set("evolution")(e.currentTarget.value)}
                placeholder="O que eu observei, o que eu orientei, o que eu peço de retorno…"
              />
            </label>
            <label class="field wide">
              <span>Procedimentos que eu fiz</span>
              <textarea
                rows={2}
                value={form().proceduresDone}
                onInput={(e) => set("proceduresDone")(e.currentTarget.value)}
              />
            </label>
            <div class="field wide">
              <span>Anexo (exame, imagem, PDF)</span>
              <div class="photo-field">
                <button type="button" class="btn ghost" onClick={() => fileInput?.click()}>
                  {form().attachmentName ? "Eu troco o anexo" : "Eu escolho o anexo"}
                </button>
                <Show when={form().attachmentName}>
                  <span>{form().attachmentName}</span>
                  <button
                    type="button"
                    class="btn ghost danger"
                    onClick={() => setForm({ ...form(), attachmentName: "", attachmentData: "" })}
                  >
                    Remover
                  </button>
                </Show>
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  aria-label="Anexo do prontuário"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => attach(e.currentTarget.files?.[0])}
                />
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button type="button" class="btn primary" onClick={save}>
              Eu salvo
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}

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
  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      props.notify(message);
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const priceOf = (insuranceId: string, procedureId: string) =>
    props.data.prices.find((p) => p.insuranceId === insuranceId && p.procedureId === procedureId);
  return (
    <section>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Convênio</th>
              <th>Registro ANS</th>
              <th>Prazo de pagamento</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.data.insurances}>
              {(ins) => (
                <tr>
                  <td>{ins.name}</td>
                  <td class="num">{ins.ansCode || "—"}</td>
                  <td class="num">{ins.paymentDays} dias</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <div class="toolbar">
        <label class="field">
          <span>Nome do convênio</span>
          <input
            value={insurance().name}
            onInput={(e) => setInsurance({ ...insurance(), name: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>Registro ANS</span>
          <input
            value={insurance().ansCode}
            onInput={(e) => setInsurance({ ...insurance(), ansCode: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>Prazo (dias)</span>
          <input
            inputMode="numeric"
            value={insurance().paymentDays}
            onInput={(e) =>
              setInsurance({
                ...insurance(),
                paymentDays: e.currentTarget.value.replace(/\D/g, ""),
              })
            }
          />
        </label>
        <button
          type="button"
          class="btn ghost"
          onClick={() =>
            run(
              () =>
                post("/api/insurances", {
                  ...insurance(),
                  paymentDays: Number(insurance().paymentDays) || 30,
                }),
              "Convênio cadastrado.",
            )
          }
        >
          Eu cadastro o convênio
        </button>
      </div>
      <h2 class="section-title">
        Minha tabela de procedimentos
        <Info text="O valor particular vale quando não há preço do convênio. A guia nasce com o preço da tabela do convênio do paciente." />
      </h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Procedimento</th>
              <th class="right">Particular</th>
              <For each={props.data.insurances}>{(ins) => <th class="right">{ins.name}</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={props.data.procedures}>
              {(proc) => (
                <tr>
                  <td class="num">{proc.code}</td>
                  <td>{proc.name}</td>
                  <td class="right num">{brl(proc.basePriceCents)}</td>
                  <For each={props.data.insurances}>
                    {(ins) => (
                      <td class="right num">
                        {priceOf(ins.id, proc.id) ? brl(priceOf(ins.id, proc.id)!.priceCents) : "—"}
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <div class="toolbar">
        <label class="field">
          <span>Código</span>
          <input
            value={procedure().code}
            onInput={(e) => setProcedure({ ...procedure(), code: e.currentTarget.value })}
            placeholder="10101012"
          />
        </label>
        <label class="field grow">
          <span>Procedimento</span>
          <input
            value={procedure().name}
            onInput={(e) => setProcedure({ ...procedure(), name: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>Valor particular (R$)</span>
          <input
            inputMode="decimal"
            value={procedure().price}
            onInput={(e) => setProcedure({ ...procedure(), price: e.currentTarget.value })}
            placeholder="250,00"
          />
        </label>
        <button
          type="button"
          class="btn ghost"
          onClick={() =>
            run(
              () =>
                post("/api/procedures", {
                  code: procedure().code,
                  name: procedure().name,
                  basePriceCents: parseMoney(procedure().price),
                }),
              "Procedimento cadastrado.",
            )
          }
        >
          Eu cadastro
        </button>
      </div>
      <div class="toolbar">
        <Picker
          label="Convênio do preço"
          value={priceForm().insuranceId}
          onChange={(v) => setPriceForm({ ...priceForm(), insuranceId: v })}
          options={props.data.insurances.map((i) => ({ value: i.id, label: i.name }))}
        />
        <Picker
          label="Procedimento do preço"
          value={priceForm().procedureId}
          onChange={(v) => setPriceForm({ ...priceForm(), procedureId: v })}
          options={props.data.procedures.map((p) => ({ value: p.id, label: p.name }))}
        />
        <label class="field">
          <span>Preço do convênio (R$)</span>
          <input
            inputMode="decimal"
            value={priceForm().price}
            onInput={(e) => setPriceForm({ ...priceForm(), price: e.currentTarget.value })}
            placeholder="140,00"
          />
        </label>
        <button
          type="button"
          class="btn primary"
          onClick={() =>
            run(
              () =>
                put("/api/insurance-prices", {
                  insuranceId: priceForm().insuranceId || props.data.insurances[0]?.id,
                  procedureId: priceForm().procedureId || props.data.procedures[0]?.id,
                  priceCents: parseMoney(priceForm().price),
                }),
              "Preço da tabela salvo.",
            )
          }
        >
          Eu salvo o preço
        </button>
      </div>
    </section>
  );
}
