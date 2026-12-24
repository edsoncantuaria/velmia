import { createSignal, For, Show } from "solid-js";
import { fmtDay, post, put } from "./api";
import { useCatalogActions } from "./catalog-actions";
import { Disclosure } from "./disclosure";
import { tr } from "./lang";
import { CpfField, PhoneField } from "./masked-input";
import { showCpf, showPhone } from "./masks";
import { available, matchesPatient } from "./options";
import { PatientFile } from "./patient-file";
import { Phone } from "./phone";
import type { Data, Notify, Patient } from "./types";
import { Avatar, DateField, Modal, PhotoField, Picker, RowMenu, useBusy } from "./ui";

type SortKey = "name" | "insuranceName" | "birthDate";

export function Patients(props: {
  data: Data;
  reload: () => Promise<void>;
  notify: Notify;
  /** Paciente vindo da busca do topo ou da agenda: a ficha já abre. */
  initialFile?: string;
  onBook: (patientId: string) => void;
  onAddNote: (patientId: string) => void;
}) {
  const [query, setQuery] = createSignal("");
  const [insurer, setInsurer] = createSignal("all");
  const [situation, setSituation] = createSignal("active");
  const [sort, setSort] = createSignal<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [fileOf, setFileOf] = createSignal(props.initialFile ?? "");
  const filePatient = () => props.data.patients.find((p) => p.id === fileOf());
  const catalog = useCatalogActions("patients", props);
  const [more, setMore] = createSignal(false);
  const [editing, setEditing] = createSignal<Partial<Patient> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const open = (patient?: Patient) => {
    setForm({
      name: patient?.name ?? "",
      document: showCpf(patient?.document ?? ""),
      birthDate: patient?.birthDate ?? "",
      phone: showPhone(patient?.phone ?? ""),
      email: patient?.email ?? "",
      insuranceId: patient?.insuranceId ?? "",
      insuranceCard: patient?.insuranceCard ?? "",
      notes: patient?.notes ?? "",
      photo: patient?.photo ?? "",
    });
    setMore(Boolean(patient?.insuranceId || patient?.insuranceCard || patient?.notes || patient?.photo));
    setEditing(patient ?? {});
  };
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    try {
      const current = editing();
      if (current?.id) await put(`/api/patients/${current.id}`, form());
      else await post("/api/patients", form());
      setEditing(null);
      props.notify(tr("Paciente salvo.", "Patient saved.", "Paciente guardado."));
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  const insurerName = () =>
    props.data.insurances.find((i) => i.id === form().insuranceId)?.name ??
    tr("Particular", "Self-pay", "Particular");
  const filtered = () => {
    const { key, dir } = sort();
    return props.data.patients
      .filter(
        (p) =>
          matchesPatient(p, query()) &&
          (insurer() === "all" || p.insuranceId === insurer()) &&
          Boolean(p.archivedAt) === (situation() === "archived"),
      )
      .sort((a, b) => dir * a[key].localeCompare(b[key]) || a.name.localeCompare(b.name));
  };
  const SortHead = (head: { key: SortKey; label: string }) => (
    <th aria-sort={sort().key !== head.key ? "none" : sort().dir === 1 ? "ascending" : "descending"}>
      <button
        type="button"
        class="th-sort"
        onClick={() => setSort({ key: head.key, dir: sort().key === head.key && sort().dir === 1 ? -1 : 1 })}
      >
        {head.label}
        <span aria-hidden="true">{sort().key === head.key ? (sort().dir === 1 ? " ↑" : " ↓") : ""}</span>
      </button>
    </th>
  );
  return (
    <section>
      <div class="toolbar">
        <label class="field grow">
          <span>{tr("Buscar paciente", "Search patient", "Buscar paciente")}</span>
          <input
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
            placeholder={tr("Nome, CPF ou telefone", "Name, tax ID or phone", "Nombre, CPF o teléfono")}
          />
        </label>
        <Picker
          label={tr("Filtrar convênio", "Filter insurer", "Filtrar convenio")}
          value={insurer()}
          onChange={setInsurer}
          options={[
            { value: "all", label: tr("Todos", "All", "Todos") },
            { value: "", label: tr("Particular", "Self-pay", "Particular") },
            ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
          ]}
        />
        <Picker
          label={tr("Cadastros", "Records shown", "Registros")}
          value={situation()}
          onChange={setSituation}
          options={[
            { value: "active", label: tr("Ativos", "Active", "Activos") },
            { value: "archived", label: tr("Arquivados", "Archived", "Archivados") },
          ]}
        />
        <button type="button" class="btn primary" onClick={() => open()}>
          {tr("Cadastrar paciente", "Add patient", "Registrar paciente")}
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <SortHead key="name" label={tr("Paciente", "Patient", "Paciente")} />
              <SortHead key="insuranceName" label={tr("Convênio", "Insurer", "Convenio")} />
              <th>{tr("Carteirinha", "Member card", "Carné")}</th>
              <th>{tr("Telefone", "Phone", "Teléfono")}</th>
              <SortHead key="birthDate" label={tr("Nascimento", "Birth date", "Nacimiento")} />
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={filtered()}>
              {(patient) => (
                <tr>
                  <td>
                    <button type="button" class="person person-btn" onClick={() => setFileOf(patient.id)}>
                      <Avatar photo={patient.photo} name={patient.name} />
                      <span>
                        {patient.name}
                        <small>{patient.email}</small>
                      </span>
                    </button>
                  </td>
                  <td>{patient.insuranceName}</td>
                  <td class="num">{patient.insuranceCard || "—"}</td>
                  <td class="num">
                    <Phone value={patient.phone} />
                  </td>
                  <td class="num">{fmtDay(patient.birthDate)}</td>
                  <td class="row-actions">
                    <RowMenu
                      label={`${tr("Ações de", "Actions for", "Acciones de")} ${patient.name}`}
                      items={[
                        {
                          label: tr("Ficha e histórico", "File and history", "Ficha e historial"),
                          onClick: () => setFileOf(patient.id),
                        },
                        { label: tr("Editar", "Edit", "Editar"), onClick: () => open(patient) },
                        {
                          label: patient.archivedAt
                            ? tr("Reativar", "Restore", "Reactivar")
                            : tr("Arquivar", "Archive", "Archivar"),
                          onClick: () => void catalog.toggle(patient),
                        },
                        { label: tr("Excluir", "Delete", "Eliminar"), onClick: () => catalog.ask(patient) },
                      ]}
                    />
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!filtered().length}>
        <div class="empty">
          <p>
            {query().trim() || insurer() !== "all" || situation() !== "active"
              ? tr("Nenhum paciente encontrado.", "No patients found.", "Ningún paciente encontrado.")
              : tr("Nenhum paciente aqui ainda.", "No patients here yet.", "Aún no hay pacientes.")}
          </p>
          <button type="button" class="btn primary" onClick={() => open()}>
            {tr("Cadastrar paciente", "Add patient", "Registrar paciente")}
          </button>
        </div>
      </Show>
      <catalog.Confirm />
      <Show when={filePatient()}>
        {(patient) => (
          <PatientFile
            patient={patient()}
            onClose={() => setFileOf("")}
            onEdit={() => {
              setFileOf("");
              open(patient());
            }}
            onBook={() => props.onBook(patient().id)}
            onAddNote={() => props.onAddNote(patient().id)}
          />
        )}
      </Show>
      <Show when={editing()}>
        <Modal
          heading={
            editing()?.id
              ? tr("Paciente", "Patient", "Paciente")
              : tr("Cadastrar paciente", "Add patient", "Registrar paciente")
          }
          onClose={() => setEditing(null)}
        >
          <div class="form-grid">
            <label class="field wide">
              <span>{tr("Nome completo", "Full name", "Nombre completo")}</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
            <CpfField
              label={tr("CPF", "Tax ID (CPF)", "CPF")}
              value={form().document}
              onChange={set("document")}
            />
            <DateField
              label={tr("Nascimento", "Birth date", "Nacimiento")}
              value={form().birthDate}
              onChange={set("birthDate")}
            />
            <PhoneField
              label={tr("Telefone", "Phone", "Teléfono")}
              value={form().phone}
              onChange={set("phone")}
            />
            <label class="field">
              <span>{tr("E-mail para lembrete", "Reminder email", "Correo para recordatorio")}</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
          </div>
          <Disclosure
            title={tr("Convênio, foto e observações", "Insurer, photo and notes", "Convenio, foto y notas")}
            summary={insurerName()}
            open={more()}
            onToggle={() => setMore(!more())}
          >
            <Picker
              label={tr("Convênio", "Insurer", "Convenio")}
              value={form().insuranceId}
              onChange={set("insuranceId")}
              options={[
                { value: "", label: tr("Particular", "Self-pay", "Particular") },
                ...available(props.data.insurances, form().insuranceId).map((i) => ({
                  value: i.id,
                  label: i.name,
                })),
              ]}
            />
            <label class="field">
              <span>{tr("Número da carteirinha", "Member card number", "Número de carné")}</span>
              <input
                value={form().insuranceCard}
                onInput={(e) => set("insuranceCard")(e.currentTarget.value)}
              />
            </label>
            <PhotoField
              label={tr("Foto do paciente", "Patient photo", "Foto del paciente")}
              value={form().photo}
              onChange={set("photo")}
              onError={(m) => props.notify(m, "warn")}
            />
            <label class="field wide">
              <span>{tr("Observações", "Notes", "Observaciones")}</span>
              <textarea rows={3} value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
            </label>
          </Disclosure>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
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
