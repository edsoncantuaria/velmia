import { createSignal, For, Show } from "solid-js";
import { fmtDay } from "./api";
import { useCatalogActions } from "./catalog-actions";
import { useClinic } from "./clinic-context";
import { PatientModal } from "./form-patient";
import { tr } from "./lang";
import { matchesPatient } from "./options";
import { PatientFile } from "./patient-file";
import { Phone } from "./phone";
import { InsurancePicker } from "./picker-catalog";
import type { Patient } from "./types";
import { Avatar, Picker, RowMenu } from "./ui";

type SortKey = "name" | "insuranceName" | "birthDate";

export function Patients(props: {
  /** Paciente vindo da busca do topo ou da agenda: a ficha já abre. */
  initialFile?: string;
  onBook: (patientId: string) => void;
  onAddNote: (patientId: string) => void;
}) {
  const clinic = useClinic();
  const [query, setQuery] = createSignal("");
  const [insurer, setInsurer] = createSignal("all");
  const [situation, setSituation] = createSignal("active");
  const [sort, setSort] = createSignal<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [fileOf, setFileOf] = createSignal(props.initialFile ?? "");
  const filePatient = () => clinic.data().patients.find((p) => p.id === fileOf());
  const catalog = useCatalogActions("patients", clinic);
  const [editing, setEditing] = createSignal<{ item?: Patient } | null>(null);
  const open = (item?: Patient) => setEditing({ item });
  const filtered = () => {
    const { key, dir } = sort();
    return clinic
      .data()
      .patients.filter(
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
        <PatientModal patient={editing()!.item} onClose={() => setEditing(null)} />
      </Show>
    </section>
  );
}
