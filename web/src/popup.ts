const GAP = 8;

/** Borda inferior realmente visível: a barra do celular cobre a página, mas não os modais. */
const visibleBottom = (trigger: HTMLElement) => {
  const bar = document.querySelector<HTMLElement>(".bottom-bar");
  if (!bar || !bar.offsetHeight || trigger.closest(".overlay")) return window.innerHeight;
  return bar.getBoundingClientRect().top;
};

/** Abre o painel para o lado em que ele cabe, para nenhuma opção ficar fora da tela. */
export function placePopup(trigger: HTMLElement, popup: HTMLElement, maxHeight: number) {
  const box = trigger.getBoundingClientRect();
  const below = visibleBottom(trigger) - box.bottom - GAP;
  const above = box.top - GAP;
  const wanted = Math.min(popup.scrollHeight + 2, maxHeight);
  const up = below < wanted && above > below;
  popup.classList.toggle("up", up);
  popup.style.maxHeight = `${Math.max(120, Math.min(maxHeight, up ? above : below))}px`;
  popup.classList.toggle("end", box.left + popup.offsetWidth > window.innerWidth - GAP);
  if (Math.max(above, below) < 120) popup.scrollIntoView({ block: "nearest" });
}
