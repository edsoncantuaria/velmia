import { createSignal, For, onMount, Show } from "solid-js";
import { api, fmtDay, post, todayLocal } from "./api";
import { AppointmentEditor } from "./appointment-editor";
import { useClinic } from "./clinic-context";
import { tr } from "./lang";
import { available } from "./options";
import { ProfessionalPicker } from "./picker-catalog";
import { PatientPicker } from "./picker-patient";
import type { Appointment } from "./types";
import { Avatar, Info, Modal, Picker, useBusy } from "./ui";

export function Records(props: {
  /** Evolução pedida pela ficha ou pela consulta: o formulário já abre preenchido. */
  noteFor?: { patientId: string; appointmentId: string };
}) {
  const clinic = useClinic();
  const [patientId, setPatientId] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [visits, setVisits] = createSignal<Appointment[]>([]);
  const [open, setOpen] = createSignal(false);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [booking, setBooking] = createSignal(false);
  const [visitsLoading, setVisitsLoading] = createSignal(false);
  let latestVisits = 0;
  /** Consultas de qualquer dia do paciente, não só do dia aberto na agenda. */
  const loadVisits = async (id: string) => {
    const ticket = ++latestVisits;
    setVisits([]);
    if (!id) return;
    setVisitsLoading(true);
    try {
      const history = await api<{ appointments: Appointment[] }>(`/api/patients/${id}/history`);
      if (ticket === latestVisits) setVisits(history.appointments);
    } catch (e) {
      clinic.notify((e as Error).message, true);
    }
    if (ticket === latestVisits) setVisitsLoading(false);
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
    const id = forPatient || patientId() || available(clinic.data().patients)[0]?.id || "";
    setForm({
      patientId: id,
      professionalId: clinic.data().professionals.find((p) => p.active)?.id ?? "",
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
      clinic.notify(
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
      clinic.notify(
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
      clinic.notify(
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
      clinic.notify(
        tr(
          "Evolução registrada no prontuário.",
          "Note added to the record.",
          "Evolución registrada en la historia clínica.",
        ),
      );
      await clinic.reload();
    } catch (e) {
      clinic.notify((e as Error).message, true);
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
      clinic.notify((e as Error).message, true);
    }
  };
  const filtered = () => {
    const text = query().trim().toLowerCase();
    return clinic
      .data()
      .records.filter(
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
        <PatientPicker
          label={tr("Paciente do prontuário", "Record patient", "Paciente de la historia")}
          value={patientId()}
          onChange={setPatientId}
          includeArchived
          extra={[{ value: "", label: tr("Todos os pacientes", "All patients", "Todos los pacientes") }]}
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
            <PatientPicker
              label={tr("Paciente", "Patient", "Paciente")}
              value={form().patientId}
              onChange={(v) => {
                setForm({ ...form(), patientId: v, appointmentId: "" });
                void loadVisits(v);
              }}
            />
            <ProfessionalPicker
              label={tr("Profissional", "Professional", "Profesional")}
              value={form().professionalId}
              onChange={set("professionalId")}
              includeArchived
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
              create={{
                label: tr("Agendar consulta", "Book visit", "Agendar consulta"),
                hint: tr(
                  "Nenhuma consulta deste paciente.",
                  "No visits for this patient.",
                  "Ninguna consulta de este paciente.",
                ),
                missing: !visitsLoading() && visits().length === 0,
                onCreate: () => setBooking(true),
              }}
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
          <Show when={booking()}>
            <AppointmentEditor
              day={todayLocal()}
              prefill={{ patientId: form().patientId, professionalId: form().professionalId }}
              onClose={() => setBooking(false)}
              onSaved={async (id) => {
                await loadVisits(form().patientId);
                linkVisit(id);
              }}
            />
          </Show>
        </Modal>
      </Show>
    </section>
  );
}
