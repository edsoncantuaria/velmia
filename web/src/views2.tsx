import { createSignal, For, Show } from "solid-js";
import { api, brl, fmtDay, parseMoney, post, put } from "./api";
import { tr } from "./lang";
import type { Data, Notify } from "./types";
import { Avatar, Info, Modal, Picker, useBusy } from "./ui";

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
      props.notify(
        tr(
          "Anexo aceito em PDF, PNG, JPEG ou WebP.",
          "Attachments accepted as PDF, PNG, JPEG or WebP.",
          "Adjunto aceptado en PDF, PNG, JPEG o WebP.",
        ),
        true,
      );
      return;
    }
    if (file.size > 2_000_000) {
      props.notify(
        tr(
          "O anexo precisa ter no máximo 2 MB.",
          "The attachment must be 2 MB or smaller.",
          "El adjunto debe pesar como máximo 2 MB.",
        ),
        true,
      );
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
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    try {
      await post("/api/records", form());
      setOpen(false);
      props.notify(
        tr(
          "Evolução registrada no prontuário.",
          "Note added to the record.",
          "Evolución registrada en la historia clínica.",
        ),
      );
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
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
          label={tr("Paciente do prontuário", "Record patient", "Paciente de la historia")}
          value={patientId()}
          onChange={setPatientId}
          options={[
            { value: "", label: tr("Todos os pacientes", "All patients", "Todos los pacientes") },
            ...props.data.patients.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Info
          text={tr(
            "Cada evolução fica ligada ao paciente, ao profissional e, quando selecionada, à consulta do dia.",
            "Each note is linked to the patient, the professional and, when selected, the day's visit.",
            "Cada evolución queda ligada al paciente, al profesional y, si se elige, a la consulta del día.",
          )}
        />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={start}>
          {tr("Registrar evolução", "Add note", "Registrar evolución")}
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
                    {tr("Anexo", "Attachment", "Adjunto")}: {record.attachmentName}
                  </button>
                </Show>
              </header>
              <p>{record.evolution}</p>
              <Show when={record.proceduresDone}>
                <p class="muted">
                  {tr("Procedimentos", "Procedures", "Procedimientos")}: {record.proceduresDone}
                </p>
              </Show>
            </article>
          )}
        </For>
        <Show when={!filtered().length}>
          <p class="empty">
            {tr(
              "Nenhuma evolução registrada ainda.",
              "No notes recorded yet.",
              "Aún no hay evoluciones registradas.",
            )}
          </p>
        </Show>
      </div>
      <Show when={open()}>
        <Modal
          heading={tr("Registrar evolução", "Add note", "Registrar evolución")}
          onClose={() => setOpen(false)}
        >
          <div class="form-grid">
            <Picker
              label={tr("Paciente", "Patient", "Paciente")}
              value={form().patientId}
              onChange={set("patientId")}
              options={props.data.patients.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Picker
              label={tr("Profissional", "Professional", "Profesional")}
              value={form().professionalId}
              onChange={set("professionalId")}
              options={props.data.professionals.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
            />
            <Picker
              label={tr("Consulta ligada", "Linked visit", "Consulta vinculada")}
              value={form().appointmentId}
              onChange={set("appointmentId")}
              options={[
                { value: "", label: tr("Sem consulta ligada", "No linked visit", "Sin consulta vinculada") },
                ...props.data.appointments
                  .filter((a) => a.patientId === form().patientId)
                  .map((a) => ({
                    value: a.id,
                    label: `${fmtDay(a.startsAt)} ${a.startsAt.slice(11)} · ${a.professionalName}`,
                  })),
              ]}
            />
            <label class="field wide">
              <span>{tr("Evolução", "Clinical note", "Evolución")}</span>
              <textarea
                rows={5}
                value={form().evolution}
                onInput={(e) => set("evolution")(e.currentTarget.value)}
                placeholder={tr(
                  "Observações, orientações, retorno solicitado…",
                  "Observations, guidance, follow-up requested…",
                  "Observaciones, indicaciones, control solicitado…",
                )}
              />
            </label>
            <label class="field wide">
              <span>
                {tr("Procedimentos realizados", "Procedures performed", "Procedimientos realizados")}
              </span>
              <textarea
                rows={2}
                value={form().proceduresDone}
                onInput={(e) => set("proceduresDone")(e.currentTarget.value)}
              />
            </label>
            <div class="field wide">
              <span>
                {tr(
                  "Anexo (exame, imagem, PDF)",
                  "Attachment (exam, image, PDF)",
                  "Adjunto (examen, imagen, PDF)",
                )}
              </span>
              <div class="photo-field">
                <button type="button" class="btn ghost" onClick={() => fileInput?.click()}>
                  {form().attachmentName
                    ? tr("Trocar anexo", "Replace attachment", "Cambiar adjunto")
                    : tr("Escolher anexo", "Choose attachment", "Elegir adjunto")}
                </button>
                <Show when={form().attachmentName}>
                  <span>{form().attachmentName}</span>
                  <button
                    type="button"
                    class="btn ghost danger"
                    onClick={() => setForm({ ...form(), attachmentName: "", attachmentData: "" })}
                  >
                    {tr("Remover", "Remove", "Quitar")}
                  </button>
                </Show>
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  aria-label={tr("Anexo do prontuário", "Record attachment", "Adjunto de la historia")}
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => attach(e.currentTarget.files?.[0])}
                />
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setOpen(false)}>
              {tr("Cancelar", "Cancel", "Cancelar")}
            </button>
            <button type="button" class="btn primary" disabled={saving()} onClick={save}>
              {tr("Salvar", "Save", "Guardar")}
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
              <th>{tr("Convênio", "Insurer", "Convenio")}</th>
              <th>{tr("Registro ANS", "ANS registry", "Registro ANS")}</th>
              <th>{tr("Prazo de pagamento", "Payment term", "Plazo de pago")}</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.data.insurances}>
              {(ins) => (
                <tr>
                  <td>{ins.name}</td>
                  <td class="num">{ins.ansCode || "—"}</td>
                  <td class="num">
                    {ins.paymentDays} {tr("dias", "days", "días")}
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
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
            value={insurance().ansCode}
            onInput={(e) => setInsurance({ ...insurance(), ansCode: e.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span>{tr("Prazo (dias)", "Term (days)", "Plazo (días)")}</span>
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
              tr("Convênio cadastrado.", "Insurer added.", "Convenio registrado."),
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
        <label class="field">
          <span>{tr("Valor particular (R$)", "Self-pay price (R$)", "Valor particular (R$)")}</span>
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
              tr("Procedimento cadastrado.", "Procedure added.", "Procedimiento registrado."),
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
          onChange={(v) => setPriceForm({ ...priceForm(), insuranceId: v })}
          options={props.data.insurances.map((i) => ({ value: i.id, label: i.name }))}
        />
        <Picker
          label={tr("Procedimento do preço", "Price procedure", "Procedimiento del precio")}
          value={priceForm().procedureId}
          onChange={(v) => setPriceForm({ ...priceForm(), procedureId: v })}
          options={props.data.procedures.map((p) => ({ value: p.id, label: p.name }))}
        />
        <label class="field">
          <span>{tr("Preço do convênio (R$)", "Insurer price (R$)", "Precio del convenio (R$)")}</span>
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
              tr("Preço da tabela salvo.", "Table price saved.", "Precio de la tabla guardado."),
            )
          }
        >
          {tr("Salvar preço", "Save price", "Guardar precio")}
        </button>
      </div>
    </section>
  );
}
