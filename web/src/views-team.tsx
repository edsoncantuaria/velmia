import { createSignal, For, Show } from "solid-js";
import { ArchivedTag, useCatalogActions } from "./catalog-actions";
import { useClinic } from "./clinic-context";
import { Empty } from "./empty";
import { RoomModal } from "./form-catalog";
import { ProfessionalModal } from "./form-professional";
import { tr } from "./lang";
import { NewButton } from "./new-button";
import { Phone } from "./phone";
import { Tabs } from "./tabs";
import type { Professional, Room } from "./types";
import { Avatar, Info, StatusDot } from "./ui";

type Tab = "professionals" | "rooms";

export function Team() {
  const clinic = useClinic();
  const [tab, setTab] = createSignal<Tab>("professionals");
  const [professional, setProfessional] = createSignal<{ item?: Professional } | null>(null);
  const [room, setRoom] = createSignal<{ item?: Room } | null>(null);
  const catalog = useCatalogActions("rooms", clinic);
  const newProfessional = () => setProfessional({});
  const newRoom = () => setRoom({});
  return (
    <section>
      <Tabs
        label={tr("Equipe e salas", "Team and rooms", "Equipo y salas")}
        items={[
          { key: "professionals", label: tr("Profissionais", "Professionals", "Profesionales") },
          { key: "rooms", label: tr("Salas", "Rooms", "Salas") },
        ]}
        active={tab()}
        onChange={setTab}
      >
        <Show when={tab() === "professionals"}>
          <div class="toolbar section-bar">
            <Info
              text={tr(
                "Profissional ativo conta no limite do plano. Quem saiu é marcado como inativo e o histórico fica.",
                "Active professionals count toward the plan limit. Anyone who left is marked inactive and the history stays.",
                "El profesional activo cuenta en el límite del plan. Quien se fue queda inactivo y el historial se conserva.",
              )}
            />
            <span class="spacer" />
            <NewButton
              label={tr("Cadastrar profissional", "Add professional", "Registrar profesional")}
              onClick={newProfessional}
            />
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
                <For each={clinic.data().professionals}>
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
                            prof.active
                              ? tr("Ativo", "Active", "Activo")
                              : tr("Inativo", "Inactive", "Inactivo")
                          }
                        />
                      </td>
                      <td>
                        <button type="button" class="link" onClick={() => setProfessional({ item: prof })}>
                          {tr("Editar", "Edit", "Editar")}
                        </button>
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
          <Show when={!clinic.data().professionals.length}>
            <Empty
              text={tr(
                "Nenhum profissional cadastrado.",
                "No professionals yet.",
                "Aún no hay profesionales.",
              )}
              action={tr("Adicionar o primeiro", "Add the first one", "Añadir el primero")}
              onAction={newProfessional}
            />
          </Show>
        </Show>
        <Show when={tab() === "rooms"}>
          <div class="toolbar section-bar">
            <NewButton label={tr("Nova sala", "New room", "Nueva sala")} onClick={newRoom} />
          </div>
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
                <For each={clinic.data().rooms}>
                  {(r) => (
                    <tr class={r.archivedAt ? "archived" : ""}>
                      <td>
                        {r.name}
                        <ArchivedTag archivedAt={r.archivedAt} />
                      </td>
                      <td>{r.kind}</td>
                      <td class="row-actions">
                        <button type="button" class="link" onClick={() => setRoom({ item: r })}>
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
          <Show when={!clinic.data().rooms.length}>
            <Empty
              text={tr("Nenhuma sala cadastrada.", "No rooms yet.", "Aún no hay salas.")}
              action={tr("Cadastrar sala", "Add room", "Registrar sala")}
              onAction={newRoom}
            />
          </Show>
        </Show>
      </Tabs>
      <catalog.Confirm />
      <Show when={professional()}>
        <ProfessionalModal professional={professional()!.item} onClose={() => setProfessional(null)} />
      </Show>
      <Show when={room()}>
        <RoomModal room={room()!.item} onClose={() => setRoom(null)} />
      </Show>
    </section>
  );
}
