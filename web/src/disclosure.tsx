import { Show, type JSX } from "solid-js";
import { StateChevron } from "./ui";

/** Seção recolhível de formulário: fechada, mostra o resumo do que está dentro. */
export function Disclosure(props: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: JSX.Element;
}) {
  return (
    <div class="disclosure">
      <button type="button" class="disclosure-head" aria-expanded={props.open} onClick={props.onToggle}>
        <strong>{props.title}</strong>
        <Show when={!props.open}>
          <small>{props.summary}</small>
        </Show>
        <StateChevron open={props.open} />
      </button>
      <Show when={props.open}>
        <div class="form-grid disclosure-body">{props.children}</div>
      </Show>
    </div>
  );
}
