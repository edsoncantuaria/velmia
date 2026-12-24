import { useClinic } from "./clinic-context";
import { tr } from "./lang";
import { useBusy } from "./ui";

/** Grava, recarrega a clínica e só então entrega o id, para o item novo já existir nas listas. */
export function useSave() {
  const clinic = useClinic();
  const [saving, guard] = useBusy();
  const save = (request: () => Promise<unknown>, message: string, done: (id: string) => void) =>
    guard(async () => {
      try {
        const result = (await request()) as { id?: string } | undefined;
        await clinic.reload();
        clinic.notify(message);
        done(result?.id ?? "");
      } catch (e) {
        clinic.notify((e as Error).message, true);
      }
    })();
  return [saving, save] as const;
}

export function FormActions(props: {
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
  saveLabel?: string;
  children?: import("solid-js").JSX.Element;
}) {
  return (
    <div class="modal-actions">
      {props.children}
      <span class="spacer" />
      <button type="button" class="btn ghost" onClick={props.onCancel}>
        {tr("Cancelar", "Cancel", "Cancelar")}
      </button>
      <button type="button" class="btn primary" disabled={props.saving} onClick={props.onSave}>
        {props.saveLabel ?? tr("Salvar", "Save", "Guardar")}
      </button>
    </div>
  );
}

/** Props comuns dos modais de cadastro: `onSaved` recebe o id para quem pediu já selecionar. */
export interface FormProps {
  onClose: () => void;
  onSaved?: (id: string) => void;
}
