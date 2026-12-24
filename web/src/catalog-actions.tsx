import { createSignal, Show } from "solid-js";
import { del, post } from "./api";
import { tr } from "./lang";
import type { Notify } from "./types";
import { ConfirmModal } from "./ui";

interface Item {
  id: string;
  name: string;
  archivedAt: string;
}

export function ArchivedTag(props: { archivedAt: string }) {
  return (
    <Show when={props.archivedAt}>
      <span class="tag">{tr("Arquivado", "Archived", "Archivado")}</span>
    </Show>
  );
}

/** Arquivar, reativar e excluir com confirmação, iguais para pacientes, salas, convênios e procedimentos. */
export function useCatalogActions(
  resource: "patients" | "rooms" | "insurances" | "procedures",
  props: { reload: () => Promise<void>; notify: Notify },
) {
  const [doomed, setDoomed] = createSignal<Item | null>(null);
  const toggle = async (item: Item) => {
    const archived = !item.archivedAt;
    try {
      await post(`/api/${resource}/${item.id}/archive`, { archived });
      props.notify(
        archived
          ? tr("Cadastro arquivado.", "Archived.", "Registro archivado.")
          : tr("Cadastro reativado.", "Restored.", "Registro reactivado."),
      );
      await props.reload();
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  };
  const remove = async () => {
    try {
      await del(`/api/${resource}/${doomed()!.id}`);
      setDoomed(null);
      props.notify(tr("Cadastro excluído.", "Deleted.", "Registro eliminado."));
      await props.reload();
    } catch (e) {
      setDoomed(null);
      props.notify((e as Error).message, true);
    }
  };
  const Confirm = () => (
    <Show when={doomed()}>
      <ConfirmModal
        heading={tr("Excluir cadastro", "Delete entry", "Eliminar registro")}
        message={tr(
          `${doomed()?.name} será apagado de vez. Se já tiver sido usado, o sistema recusa e você pode arquivar.`,
          `${doomed()?.name} will be permanently deleted. If it has been used, the system refuses and you can archive it.`,
          `${doomed()?.name} se eliminará definitivamente. Si ya fue usado, el sistema lo rechaza y puede archivarlo.`,
        )}
        confirmLabel={tr("Excluir", "Delete", "Eliminar")}
        danger
        onConfirm={remove}
        onClose={() => setDoomed(null)}
      />
    </Show>
  );
  const ask = (item: Item) => void setDoomed(item);
  return { toggle, ask, Confirm };
}
