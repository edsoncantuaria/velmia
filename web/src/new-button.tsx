import Plus from "lucide-solid/icons/plus";

/** Botão de cadastro no topo da seção. */
export function NewButton(props: { label: string; onClick: () => void }) {
  return (
    <button type="button" class="btn primary" onClick={props.onClick}>
      <Plus size={16} aria-hidden="true" />
      {props.label}
    </button>
  );
}
