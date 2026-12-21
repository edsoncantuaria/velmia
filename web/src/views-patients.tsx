import { createSignal, For, Show } from "solid-js";
import { fmtDay, post, put } from "./api";
import { tr } from "./lang";
import type { Data, Notify, Patient, Professional } from "./types";
import { Avatar, DateField, Info, Modal, PhotoField, Picker, RowMenu, StatusDot, useBusy } from "./ui";

export function Patients(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [query, setQuery] = createSignal("");
  const [editing, setEditing] = createSignal<Partial<Patient> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const open = (patient?: Patient) => {
    setForm({
      name: patient?.name ?? "",
      document: patient?.document ?? "",
      birthDate: patient?.birthDate ?? "",
      phone: patient?.phone ?? "",
      email: patient?.email ?? "",
      insuranceId: patient?.insuranceId ?? "",
      insuranceCard: patient?.insuranceCard ?? "",
      notes: patient?.notes ?? "",
      photo: patient?.photo ?? "",
    });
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
  const filtered = () =>
    props.data.patients.filter((p) => p.name.toLowerCase().includes(query().toLowerCase()));
  return (
    <section>
      <div class="toolbar">
        <label class="field grow">
          <span>{tr("Buscar paciente", "Search patient", "Buscar paciente")}</span>
          <input
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
            placeholder={tr("Nome do paciente", "Patient name", "Nombre del paciente")}
          />
        </label>
        <button type="button" class="btn primary" onClick={() => open()}>
          {tr("Cadastrar paciente", "Add patient", "Registrar paciente")}
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Paciente", "Patient", "Paciente")}</th>
              <th>{tr("Convênio", "Insurer", "Convenio")}</th>
              <th>{tr("Carteirinha", "Member card", "Carné")}</th>
              <th>{tr("Telefone", "Phone", "Teléfono")}</th>
              <th>{tr("Nascimento", "Birth date", "Nacimiento")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={filtered()}>
              {(patient) => (
                <tr>
                  <td>
                    <span class="person">
                      <Avatar photo={patient.photo} name={patient.name} />
                      <span>
                        {patient.name}
                        <small>{patient.email}</small>
                      </span>
                    </span>
                  </td>
                  <td>{patient.insuranceName}</td>
                  <td class="num">{patient.insuranceCard || "—"}</td>
                  <td class="num">{patient.phone || "—"}</td>
                  <td class="num">{fmtDay(patient.birthDate)}</td>
                  <td class="row-actions">
                    <RowMenu
                      label={`${tr("Ações de", "Actions for", "Acciones de")} ${patient.name}`}
                      items={[{ label: tr("Editar", "Edit", "Editar"), onClick: () => open(patient) }]}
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
            {query().trim()
              ? tr("Nenhum paciente encontrado.", "No patients found.", "Ningún paciente encontrado.")
              : tr("Nenhum paciente aqui ainda.", "No patients here yet.", "Aún no hay pacientes.")}
          </p>
          <button type="button" class="btn primary" onClick={() => open()}>
            {tr("Cadastrar paciente", "Add patient", "Registrar paciente")}
          </button>
        </div>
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
            <PhotoField
              label={tr("Foto do paciente", "Patient photo", "Foto del paciente")}
              value={form().photo}
              onChange={set("photo")}
              onError={(m) => props.notify(m, true)}
            />
            <label class="field">
              <span>{tr("Nome completo", "Full name", "Nombre completo")}</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>{tr("CPF", "Tax ID (CPF)", "CPF")}</span>
              <input value={form().document} onInput={(e) => set("document")(e.currentTarget.value)} />
            </label>
            <DateField
              label={tr("Nascimento", "Birth date", "Nacimiento")}
              value={form().birthDate}
              onChange={set("birthDate")}
            />
            <label class="field">
              <span>{tr("Telefone", "Phone", "Teléfono")}</span>
              <input value={form().phone} onInput={(e) => set("phone")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>{tr("E-mail para lembrete", "Reminder email", "Correo para recordatorio")}</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
            <Picker
              label={tr("Convênio", "Insurer", "Convenio")}
              value={form().insuranceId}
              onChange={set("insuranceId")}
              options={[
                { value: "", label: tr("Particular", "Self-pay", "Particular") },
                ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
              ]}
            />
            <label class="field">
              <span>{tr("Número da carteirinha", "Member card number", "Número de carné")}</span>
              <input
                value={form().insuranceCard}
                onInput={(e) => set("insuranceCard")(e.currentTarget.value)}
              />
            </label>
            <label class="field wide">
              <span>{tr("Observações", "Notes", "Observaciones")}</span>
              <textarea rows={3} value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
            </label>
          </div>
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

export function Team(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [editing, setEditing] = createSignal<Partial<Professional> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [room, setRoom] = createSignal({ name: "", kind: "" });
  const open = (prof?: Professional) => {
    setForm({
      name: prof?.name ?? "",
      specialty: prof?.specialty ?? "",
      council: prof?.council ?? "",
      email: prof?.email ?? "",
      phone: prof?.phone ?? "",
      photo: prof?.photo ?? "",
      active: prof && !prof.active ? "nao" : "sim",
    });
    setEditing(prof ?? {});
  };
  const set = (key: string) => (value: string) => setForm({ ...form(), [key]: value });
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    const payload = { ...form(), active: form().active === "sim" };
    try {
      const current = editing();
      if (current?.id) await put(`/api/professionals/${current.id}`, payload);
      else await post("/api/professionals", payload);
      setEditing(null);
      props.notify(tr("Profissional salvo.", "Professional saved.", "Profesional guardado."));
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  const saveRoom = guard(async () => {
    try {
      await post("/api/rooms", room());
      setRoom({ name: "", kind: "" });
      props.notify(tr("Sala cadastrada.", "Room added.", "Sala registrada."));
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  return (
    <section>
      <div class="toolbar">
        <Info
          text={tr(
            "Profissional ativo conta no limite do plano. Quem saiu é marcado como inativo e o histórico fica.",
            "Active professionals count toward the plan limit. Anyone who left is marked inactive and the history stays.",
            "El profesional activo cuenta en el límite del plan. Quien se fue queda inactivo y el historial se conserva.",
          )}
        />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={() => open()}>
          {tr("Cadastrar profissional", "Add professional", "Registrar profesional")}
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Profissional", "Professional", "Profesional")}</th>
              <th>{tr("Especialidade", "Specialty", "Especialidad")}</th>
              <th>{tr("Registro", "License", "Registro")}</th>
              <th>{tr("Contato", "Contact", "Contacto")}</th>
              <th>{tr("Situação", "Status", "Situación")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={props.data.professionals}>
              {(prof) => (
                <tr>
                  <td>
                    <span class="person">
                      <Avatar photo={prof.photo} name={prof.name} />
                      {prof.name}
                    </span>
                  </td>
                  <td>{prof.specialty}</td>
                  <td class="num">{prof.council}</td>
                  <td>
                    {prof.email}
                    <small class="block">{prof.phone}</small>
                  </td>
                  <td>
                    <StatusDot
                      status={prof.active ? "confirmado" : "cancelado"}
                      label={
                        prof.active ? tr("Ativo", "Active", "Activo") : tr("Inativo", "Inactive", "Inactivo")
                      }
                    />
                  </td>
                  <td>
                    <button type="button" class="link" onClick={() => open(prof)}>
                      {tr("Editar", "Edit", "Editar")}
                    </button>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <h2 class="section-title">{tr("Salas", "Rooms", "Salas")}</h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Sala", "Room", "Sala")}</th>
              <th>{tr("Uso", "Use", "Uso")}</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.data.rooms}>
              {(r) => (
                <tr>
                  <td>{r.name}</td>
                  <td>{r.kind}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <div class="toolbar">
        <label class="field">
          <span>{tr("Nome da sala", "Room name", "Nombre de la sala")}</span>
          <input
            value={room().name}
            onInput={(e) => setRoom({ ...room(), name: e.currentTarget.value })}
            placeholder={tr("Sala 4", "Room 4", "Sala 4")}
          />
        </label>
        <label class="field">
          <span>{tr("Uso", "Use", "Uso")}</span>
          <input
            value={room().kind}
            onInput={(e) => setRoom({ ...room(), kind: e.currentTarget.value })}
            placeholder={tr("Consultório", "Exam room", "Consultorio")}
          />
        </label>
        <button type="button" class="btn ghost" disabled={saving()} onClick={saveRoom}>
          {tr("Adicionar sala", "Add room", "Añadir sala")}
        </button>
      </div>
      <Show when={editing()}>
        <Modal
          heading={
            editing()?.id
              ? tr("Profissional", "Professional", "Profesional")
              : tr("Cadastrar profissional", "Add professional", "Registrar profesional")
          }
          onClose={() => setEditing(null)}
        >
          <div class="form-grid">
            <PhotoField
              label={tr("Foto do profissional", "Professional photo", "Foto del profesional")}
              value={form().photo}
              onChange={set("photo")}
              onError={(m) => props.notify(m, true)}
            />
            <label class="field">
              <span>{tr("Nome completo", "Full name", "Nombre completo")}</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>{tr("Especialidade", "Specialty", "Especialidad")}</span>
              <input
                value={form().specialty}
                onInput={(e) => set("specialty")(e.currentTarget.value)}
                placeholder={tr(
                  "Cardiologia, Odontologia…",
                  "Cardiology, Dentistry…",
                  "Cardiología, Odontología…",
                )}
              />
            </label>
            <label class="field">
              <span>{tr("Registro (CRM/CRO)", "License (CRM/CRO)", "Registro (CRM/CRO)")}</span>
              <input value={form().council} onInput={(e) => set("council")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>{tr("E-mail", "Email", "Correo")}</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>{tr("Telefone", "Phone", "Teléfono")}</span>
              <input value={form().phone} onInput={(e) => set("phone")(e.currentTarget.value)} />
            </label>
            <Picker
              label={tr("Situação", "Status", "Situación")}
              value={form().active}
              onChange={set("active")}
              options={[
                { value: "sim", label: tr("Ativo na agenda", "Active on schedule", "Activo en la agenda") },
                { value: "nao", label: tr("Inativo", "Inactive", "Inactivo") },
              ]}
            />
          </div>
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
