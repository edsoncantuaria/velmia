import { Show } from "solid-js";

/** Lista vazia: diz o que falta e já oferece o caminho. */
export function Empty(props: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div class="empty">
      <p>{props.text}</p>
      <Show when={props.action}>
        <button type="button" class="btn outline" onClick={() => props.onAction?.()}>
          {props.action}
        </button>
      </Show>
    </div>
  );
}
