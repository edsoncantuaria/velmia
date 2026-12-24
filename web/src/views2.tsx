import { createSignal, For, onMount, Show } from "solid-js";
import { api, fmtDay, post } from "./api";
import { tr } from "./lang";
import { available } from "./options";
import type { Appointment, Data, Notify } from "./types";
import { Avatar, Info, Modal, Picker, useBusy } from "./ui";

export function Records(props: {
  data: Data;
  reload: () => Promise<void>;
  notify: Notify;
  /** Evolução pedida pela ficha ou pela consulta: o formulário já abre preenchido. */
  noteFor?: { patientId: string; appointmentId: string };
}) {
  const [patientId, setPatientId] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [visits, setVisits] = createSignal<Appointment[]>([]);
  const [open, setOpen] = createSignal(false);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  let latestVisits = 0;
  /** Consultas de qualquer dia do paciente, não só do dia aberto na agenda. */
  const loadVisits = async (id: string) => {
    const ticket = ++latestVisits;
    setVisits([]);
    if (!id) return;
    try {
      const history = await api<{ appointments: Appointment[] }>(`/api/patients/${id}/history`);
      if (ticket === latestVisits) setVisits(history.appointments);
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  /** Ligar a consulta traz o profissional e o procedimento dela. */
  const linkVisit = (appointmentId: string) => {
    const visit = visits().find((a) => a.id === appointmentId);
    setForm({
      ...form(),
      appointmentId,
      professionalId: visit?.professionalId ?? form().professionalId,
      proceduresDone: form().proceduresDone || (visit?.procedureName ?? ""),
    });
  };
  const start = async (forPatient = "", appointmentId = "") => {
    const id = forPatient || patientId() || available(props.data.patients)[0]?.id || "";
    setForm({
      patientId: id,
      professionalId: props.data.professionals.find((p) => p.active)?.id ?? "",
      appointmentId: "",
      evolution: "",
      proceduresDone: "",
      attachmentName: "",
      attachmentData: "",
    });
    setOpen(true);
    await loadVisits(id);
    if (appointmentId) linkVisit(appointmentId);
  };
  onMount(() => {
    if (props.noteFor) void start(props.noteFor.patientId, props.noteFor.appointmentId);
  });
  const attach = (file: File | undefined) => {
    if (!file) return;
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      props.notify(
        tr(
          "Anexo aceito em PDF, PNG, JPEG ou WebP.",
          "Attachments accepted as PDF, PNG, JPEG or WebP.",
          "Adjunto aceptado en PDF, PNG, JPEG o WebP.",
        ),
        "warn",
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
        "warn",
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
    reader.onerror = () =>
      props.notify(
        tr("Não foi possível ler o arquivo.", "Could not read the file.", "No se pudo leer el archivo."),
        true,
      );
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
  const filtered = () => {
    const text = query().trim().toLowerCase();
    return props.data.records.filter(
      (r) =>
        (!patientId() || r.patientId === patientId()) &&
        `${r.patientName} ${r.professionalName} ${r.evolution} ${r.proceduresDone}`
          .toLowerCase()
          .includes(text),
    );
  };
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
        <label class="field grow">
          <span>{tr("Buscar no texto", "Search notes", "Buscar en el texto")}</span>
          <input type="search" value={query()} onInput={(e) => setQuery(e.currentTarget.value)} />
        </label>
        <Info
          text={tr(
            "Cada evolução fica ligada ao paciente, ao profissional e, quando selecionada, à consulta do dia.",
            "Each note is linked to the patient, the professional and, when selected, the day's visit.",
            "Cada evolución queda ligada al paciente, al profesional y, si se elige, a la consulta del día.",
          )}
        />
        <button type="button" class="btn primary" onClick={() => void start()}>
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
            {query().trim()
              ? tr(
                  "Nenhuma evolução com esse texto.",
                  "No notes match this text.",
                  "Ninguna evolución con ese texto.",
                )
              : patientId()
                ? tr(
                    "Nenhuma evolução para este paciente.",
                    "No notes for this patient.",
                    "Ninguna evolución para este paciente.",
                  )
                : tr(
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
              onChange={(v) => {
                setForm({ ...form(), patientId: v, appointmentId: "" });
                void loadVisits(v);
              }}
              options={available(props.data.patients, form().patientId).map((p) => ({
                value: p.id,
                label: p.name,
              }))}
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
              onChange={linkVisit}
              options={[
                { value: "", label: tr("Sem consulta ligada", "No linked visit", "Sin consulta vinculada") },
                ...visits().map((a) => ({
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
                  onChange={(e) => {
                    attach(e.currentTarget.files?.[0]);
                    e.currentTarget.value = "";
                  }}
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
