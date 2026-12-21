import { createSignal, onCleanup, Show } from "solid-js";

interface Tip {
  text: string;
  x: number;
  y: number;
  below: boolean;
}

const HOVER_DELAY = 350;
const GAP = 8;

/**
 * Tooltip próprio do Velmia. Qualquer elemento com `data-tip="texto"` ganha a dica ao passar o mouse
 * (atraso curto) ou ao receber foco por teclado (imediata); some com Esc, clique, rolagem ou saída.
 * Fica em `position: fixed`, então nenhum overflow da grade ou de painéis a corta.
 * `data-tip=""` neutraliza a dica herdada de um ancestral.
 */
export function TooltipHost() {
  const [tip, setTip] = createSignal<Tip | null>(null);
  let timer: number | undefined;
  let anchor: HTMLElement | null = null;
  let pointer = { x: 0, y: 0 };
  let el: HTMLDivElement | undefined;

  const hide = () => {
    window.clearTimeout(timer);
    anchor = null;
    setTip(null);
  };
  const find = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null;
  const show = (node: HTMLElement, atPointer: boolean) => {
    const text = node.dataset.tip ?? "";
    if (!text) return hide();
    const rect = node.getBoundingClientRect();
    const x = atPointer ? pointer.x : rect.left + rect.width / 2;
    const top = atPointer ? pointer.y : rect.top;
    const bottom = atPointer ? pointer.y : rect.bottom;
    const below = top < 56;
    setTip({ text, x, y: below ? bottom + GAP + (atPointer ? 14 : 0) : top - GAP, below });
  };
  const schedule = (node: HTMLElement | null, delay: number, atPointer: boolean) => {
    window.clearTimeout(timer);
    setTip(null);
    if (!node || !node.dataset.tip) return hide();
    anchor = node;
    if (delay === 0) show(node, atPointer);
    else timer = window.setTimeout(() => anchor && show(anchor, atPointer), delay);
  };

  const onOver = (e: MouseEvent) => {
    pointer = { x: e.clientX, y: e.clientY };
    const node = find(e.target);
    if (node === anchor) return;
    schedule(node, HOVER_DELAY, node?.hasAttribute("data-tip-pointer") ?? false);
  };
  const onFocus = (e: FocusEvent) => {
    const node = find(e.target);
    if (!node || !(e.target as Element).matches(":focus-visible")) return;
    schedule(node, 0, false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") hide();
  };

  document.addEventListener("mouseover", onOver);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("focusout", hide);
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("keydown", onKey);
  window.addEventListener("scroll", hide, true);
  onCleanup(() => {
    window.clearTimeout(timer);
    document.removeEventListener("mouseover", onOver);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("focusout", hide);
    document.removeEventListener("pointerdown", hide, true);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", hide, true);
  });

  /** Mantém a dica dentro da janela: calcula o deslocamento horizontal depois de medida. */
  const place = (node: HTMLDivElement) => {
    el = node;
    queueMicrotask(() => {
      const t = tip();
      if (!el || !t) return;
      const half = el.offsetWidth / 2;
      const left = Math.min(Math.max(t.x, half + 8), window.innerWidth - half - 8);
      el.style.left = `${left}px`;
      el.style.visibility = "visible";
    });
  };

  return (
    <Show when={tip()}>
      {(t) => (
        <div
          ref={place}
          class={`tip${t().below ? " below" : ""}`}
          role="tooltip"
          style={{ top: `${t().y}px`, left: `${t().x}px`, visibility: "hidden" }}
        >
          {t().text}
        </div>
      )}
    </Show>
  );
}
