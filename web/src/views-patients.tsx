import { createSignal, For, Show } from "solid-js";
import { fmtDay, post, put } from "./api";
import type { Data, Notify, Patient, Professional } from "./types";
import { Avatar, DateField, Info, Modal, PhotoField, Picker, RowMenu, StatusDot } from "./ui";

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
  const save = async () => {
    try {
      const current = editing();
      if (current?.id) await put(`/api/patients/${current.id}`, form());
      else await post("/api/patients", form());
      setEditing(null);
      props.notify("Paciente salvo.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const filtered = () =>
    props.data.patients.filter((p) => p.name.toLowerCase().includes(query().toLowerCase()));
  return (
    <section>
      <div class="toolbar">
        <label class="field grow">
          <span>Buscar paciente</span>
          <input
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
            placeholder="Nome do paciente"
          />
        </label>
        <button type="button" class="btn primary" onClick={() => open()}>
          Cadastrar paciente
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Paciente</th>
              <th>Convênio</th>
              <th>Carteirinha</th>
              <th>Telefone</th>
              <th>Nascimento</th>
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
                      label={`Ações de ${patient.name}`}
                      items={[{ label: "Editar", onClick: () => open(patient) }]}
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
          <p>{query().trim() ? "Nenhum paciente encontrado." : "Nenhum paciente aqui ainda."}</p>
          <button type="button" class="btn primary" onClick={() => open()}>
            Cadastrar paciente
          </button>
        </div>
      </Show>
      <Show when={editing()}>
        <Modal heading={editing()?.id ? "Paciente" : "Cadastrar paciente"} onClose={() => setEditing(null)}>
          <div class="form-grid">
            <PhotoField
              label="Foto do paciente"
              value={form().photo}
              onChange={set("photo")}
              onError={(m) => props.notify(m, true)}
            />
            <label class="field">
              <span>Nome completo</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>CPF</span>
              <input value={form().document} onInput={(e) => set("document")(e.currentTarget.value)} />
            </label>
            <DateField label="Nascimento" value={form().birthDate} onChange={set("birthDate")} />
            <label class="field">
              <span>Telefone</span>
              <input value={form().phone} onInput={(e) => set("phone")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>E-mail para lembrete</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
            <Picker
              label="Convênio"
              value={form().insuranceId}
              onChange={set("insuranceId")}
              options={[
                { value: "", label: "Particular" },
                ...props.data.insurances.map((i) => ({ value: i.id, label: i.name })),
              ]}
            />
            <label class="field">
              <span>Número da carteirinha</span>
              <input
                value={form().insuranceCard}
                onInput={(e) => set("insuranceCard")(e.currentTarget.value)}
              />
            </label>
            <label class="field wide">
              <span>Observações</span>
              <textarea rows={3} value={form().notes} onInput={(e) => set("notes")(e.currentTarget.value)} />
            </label>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" class="btn primary" onClick={save}>
              Salvar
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
  const save = async () => {
    const payload = { ...form(), active: form().active === "sim" };
    try {
      const current = editing();
      if (current?.id) await put(`/api/professionals/${current.id}`, payload);
      else await post("/api/professionals", payload);
      setEditing(null);
      props.notify("Profissional salvo.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const saveRoom = async () => {
    try {
      await post("/api/rooms", room());
      setRoom({ name: "", kind: "" });
      props.notify("Sala cadastrada.");
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  return (
    <section>
      <div class="toolbar">
        <Info text="Profissional ativo conta no limite do plano. Quem saiu é marcado como inativo e o histórico fica." />
        <span class="spacer" />
        <button type="button" class="btn primary" onClick={() => open()}>
          Cadastrar profissional
        </button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Profissional</th>
              <th>Especialidade</th>
              <th>Registro</th>
              <th>Contato</th>
              <th>Situação</th>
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
                      label={prof.active ? "Ativo" : "Inativo"}
                    />
                  </td>
                  <td>
                    <button type="button" class="link" onClick={() => open(prof)}>
                      Editar
                    </button>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <h2 class="section-title">Salas</h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Sala</th>
              <th>Uso</th>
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
          <span>Nome da sala</span>
          <input
            value={room().name}
            onInput={(e) => setRoom({ ...room(), name: e.currentTarget.value })}
            placeholder="Sala 4"
          />
        </label>
        <label class="field">
          <span>Uso</span>
          <input
            value={room().kind}
            onInput={(e) => setRoom({ ...room(), kind: e.currentTarget.value })}
            placeholder="Consultório"
          />
        </label>
        <button type="button" class="btn ghost" onClick={saveRoom}>
          Adicionar sala
        </button>
      </div>
      <Show when={editing()}>
        <Modal
          heading={editing()?.id ? "Profissional" : "Cadastrar profissional"}
          onClose={() => setEditing(null)}
        >
          <div class="form-grid">
            <PhotoField
              label="Foto do profissional"
              value={form().photo}
              onChange={set("photo")}
              onError={(m) => props.notify(m, true)}
            />
            <label class="field">
              <span>Nome completo</span>
              <input value={form().name} onInput={(e) => set("name")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>Especialidade</span>
              <input
                value={form().specialty}
                onInput={(e) => set("specialty")(e.currentTarget.value)}
                placeholder="Cardiologia, Odontologia…"
              />
            </label>
            <label class="field">
              <span>Registro (CRM/CRO)</span>
              <input value={form().council} onInput={(e) => set("council")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>E-mail</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>Telefone</span>
              <input value={form().phone} onInput={(e) => set("phone")(e.currentTarget.value)} />
            </label>
            <Picker
              label="Situação"
              value={form().active}
              onChange={set("active")}
              options={[
                { value: "sim", label: "Ativo na agenda" },
                { value: "nao", label: "Inativo" },
              ]}
            />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" class="btn primary" onClick={save}>
              Salvar
            </button>
          </div>
        </Modal>
      </Show>
    </section>
  );
}
