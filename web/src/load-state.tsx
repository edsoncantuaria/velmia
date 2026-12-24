import { Show } from "solid-js";
import { tr } from "./lang";

export const loadingText = () => tr("Carregando…", "Loading…", "Cargando…");

/** Estado honesto de uma área que busca dados: carregando, ou erro com nova tentativa. */
export function LoadState(props: { error?: string; onRetry?: () => void; label?: string }) {
  return (
    <Show
      when={props.error}
      fallback={
        <p class="loading" aria-busy="true">
          {props.label ?? loadingText()}
        </p>
      }
    >
      <div class="load-error" role="alert">
        <p>{props.error}</p>
        <button type="button" class="btn outline" onClick={() => props.onRetry?.()}>
          {tr("Tentar de novo", "Try again", "Intentar de nuevo")}
        </button>
      </div>
    </Show>
  );
}
