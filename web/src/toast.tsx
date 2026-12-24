import { createSignal, onCleanup, Show } from "solid-js";
import CircleCheck from "lucide-solid/icons/circle-check";
import TriangleAlert from "lucide-solid/icons/triangle-exclamation-point";
import CircleX from "lucide-solid/icons/circle-x";
import X from "lucide-solid/icons/x";
import { tr } from "./lang";
import type { Notify } from "./types";

type Tone = "ok" | "warn" | "error";
interface ToastState {
  message: string;
  tone: Tone;
  actionLabel?: string;
  action?: () => void;
}
const DURATION: Record<Tone, number> = { ok: 6000, warn: 8000, error: 9000 };
const ICONS = { ok: CircleCheck, warn: TriangleAlert, error: CircleX };

/** Um aviso por vez: o novo substitui o anterior e reinicia o próprio tempo. */
export function createToast() {
  const [toast, setToast] = createSignal<ToastState | null>(null);
  let timer: number | undefined;
  const hold = () => window.clearTimeout(timer);
  const dismiss = () => {
    hold();
    setToast(null);
  };
  const release = () => {
    hold();
    const current = toast();
    if (current) timer = window.setTimeout(dismiss, DURATION[current.tone]);
  };
  const notify: Notify = (message, level = false, action) => {
    const tone: Tone = level === "warn" ? "warn" : level ? "error" : "ok";
    setToast({ message, tone, actionLabel: action?.label, action: action?.run });
    release();
  };
  onCleanup(hold);
  return { toast, notify, dismiss, hold, release };
}

/** A região viva fica sempre na página, para o leitor de tela anunciar o aviso que entra nela. */
export function ToastRegion(props: ReturnType<typeof createToast>) {
  return (
    <div role="status" aria-live={props.toast()?.tone === "error" ? "assertive" : "polite"}>
      <Show when={props.toast()} keyed>
        {(current) => {
          const Icon = ICONS[current.tone];
          return (
            <div
              class={`toast ${current.tone}`}
              onMouseEnter={() => props.hold()}
              onMouseLeave={() => props.release()}
              onFocusIn={() => props.hold()}
              onFocusOut={() => props.release()}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{current.message}</span>
              <Show when={current.action}>
                <button
                  type="button"
                  class="toast-action"
                  onClick={() => {
                    props.dismiss();
                    current.action?.();
                  }}
                >
                  {current.actionLabel}
                </button>
              </Show>
              <button
                type="button"
                class="toast-close"
                aria-label={tr("Dispensar aviso", "Dismiss notice", "Descartar aviso")}
                onClick={() => props.dismiss()}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          );
        }}
      </Show>
    </div>
  );
}
