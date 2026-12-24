import { createSignal, For, Show } from "solid-js";
import { post, put } from "./api";
import { ArchivedTag, useCatalogActions } from "./catalog-actions";
import { tr } from "./lang";
import { showPhone } from "./masks";
import { PhoneField } from "./masked-input";
import { Phone } from "./phone";
import type { Data, Notify, Professional, Room } from "./types";
import { Avatar, Info, Modal, PhotoField, Picker, StatusDot, useBusy } from "./ui";

export function Team(props: { data: Data; reload: () => Promise<void>; notify: Notify }) {
  const [editing, setEditing] = createSignal<Partial<Professional> | null>(null);
  const [form, setForm] = createSignal<Record<string, string>>({});
  const [room, setRoom] = createSignal({ name: "", kind: "" });
  const [editingRoom, setEditingRoom] = createSignal<Room | null>(null);
  const catalog = useCatalogActions("rooms", props);
  const open = (prof?: Professional) => {
    setForm({
      name: prof?.name ?? "",
      specialty: prof?.specialty ?? "",
      council: prof?.council ?? "",
      email: prof?.email ?? "",
      phone: showPhone(prof?.phone ?? ""),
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
  const updateRoom = guard(async () => {
    try {
      await put(`/api/rooms/${editingRoom()!.id}`, editingRoom());
      setEditingRoom(null);
      props.notify(tr("Sala salva.", "Room saved.", "Sala guardada."));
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
                    <small class="block">
                      <Show when={prof.phone}>
                        <Phone value={prof.phone} />
                      </Show>
                    </small>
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
      <Show when={!props.data.professionals.length}>
        <p class="empty">
          {tr("Nenhum profissional cadastrado.", "No professionals yet.", "Aún no hay profesionales.")}
        </p>
      </Show>
      <h2 class="section-title">{tr("Salas", "Rooms", "Salas")}</h2>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{tr("Sala", "Room", "Sala")}</th>
              <th>{tr("Uso", "Use", "Uso")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={props.data.rooms}>
              {(r) => (
                <tr class={r.archivedAt ? "archived" : ""}>
                  <td>
                    {r.name}
                    <ArchivedTag archivedAt={r.archivedAt} />
                  </td>
                  <td>{r.kind}</td>
                  <td class="row-actions">
                    <button type="button" class="link" onClick={() => setEditingRoom({ ...r })}>
                      {tr("Editar", "Edit", "Editar")}
                    </button>{" "}
                    <button type="button" class="link" onClick={() => void catalog.toggle(r)}>
                      {r.archivedAt
                        ? tr("Reativar", "Restore", "Reactivar")
                        : tr("Arquivar", "Archive", "Archivar")}
                    </button>{" "}
                    <button type="button" class="link danger" onClick={() => catalog.ask(r)}>
                      {tr("Excluir", "Delete", "Eliminar")}
                    </button>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={!props.data.rooms.length}>
        <p class="empty">{tr("Nenhuma sala cadastrada.", "No rooms yet.", "Aún no hay salas.")}</p>
      </Show>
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
      <catalog.Confirm />
      <Show when={editingRoom()}>
        <Modal heading={tr("Editar sala", "Edit room", "Editar sala")} onClose={() => setEditingRoom(null)}>
          <div class="form-grid">
            <label class="field">
              <span>{tr("Nome da sala", "Room name", "Nombre de la sala")}</span>
              <input
                value={editingRoom()!.name}
                onInput={(e) => setEditingRoom({ ...editingRoom()!, name: e.currentTarget.value })}
              />
            </label>
            <label class="field">
              <span>{tr("Uso", "Use", "Uso")}</span>
              <input
                value={editingRoom()!.kind}
                onInput={(e) => setEditingRoom({ ...editingRoom()!, kind: e.currentTarget.value })}
              />
            </label>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" onClick={() => setEditingRoom(null)}>
              {tr("Cancelar", "Cancel", "Cancelar")}
            </button>
            <button type="button" class="btn primary" disabled={saving()} onClick={updateRoom}>
              {tr("Salvar", "Save", "Guardar")}
            </button>
          </div>
        </Modal>
      </Show>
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
              onError={(m) => props.notify(m, "warn")}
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
              <input
                value={form().council}
                onInput={(e) => set("council")(e.currentTarget.value.toUpperCase())}
              />
            </label>
            <label class="field">
              <span>{tr("E-mail", "Email", "Correo")}</span>
              <input type="email" value={form().email} onInput={(e) => set("email")(e.currentTarget.value)} />
            </label>
            <PhoneField
              label={tr("Telefone", "Phone", "Teléfono")}
              value={form().phone}
              onChange={set("phone")}
            />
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
