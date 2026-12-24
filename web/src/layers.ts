import { createEffect, onCleanup } from "solid-js";

/** Pilha de camadas abertas (modal, menu, calendário): Esc fecha só a de cima. */
const stack: (() => void)[] = [];
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !stack.length) return;
  e.preventDefault();
  stack[stack.length - 1]();
});

/** Enquanto `open`, registra a camada; com `inside`, um toque fora desses elementos também fecha. */
export function useDismiss(open: () => boolean, close: () => void, inside?: () => (Element | undefined)[]) {
  createEffect(() => {
    if (!open()) return;
    const layer = () => close();
    stack.push(layer);
    const outside = (e: PointerEvent) => {
      if (inside && !inside().some((el) => el?.contains(e.target as Node))) close();
    };
    document.addEventListener("pointerdown", outside, true);
    onCleanup(() => {
      stack.splice(stack.indexOf(layer), 1);
      document.removeEventListener("pointerdown", outside, true);
    });
  });
}
