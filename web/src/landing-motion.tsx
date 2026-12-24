import { createEffect, createSignal, on, onCleanup, onMount } from "solid-js";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Marca o documento quando há movimento liberado; o CSS só esconde antes da entrada nesse caso. */
export const enableMotion = () => {
  if (!reducedMotion()) document.documentElement.classList.add("motion");
};

/** Diretiva de ref: adiciona `.in` na primeira vez que o elemento entra na janela. */
export function reveal(el: HTMLElement) {
  if (reducedMotion() || !("IntersectionObserver" in window)) {
    el.classList.add("in");
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        el.classList.add("in");
        io.disconnect();
      }
    },
    { threshold: 0.18 },
  );
  io.observe(el);
  onCleanup(() => io.disconnect());
}

/** Progresso de rolagem (0–1) de um elemento, escrito direto na variável CSS `--p`, sem re-render. */
export function spineProgress(el: HTMLElement) {
  let frame = 0;
  const update = () => {
    frame = 0;
    const rect = el.getBoundingClientRect();
    const reach = window.innerHeight * 0.62;
    const p = Math.max(0, Math.min(1, (reach - rect.top) / rect.height));
    el.style.setProperty("--p", reducedMotion() ? "1" : p.toFixed(4));
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  onCleanup(() => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    if (frame) cancelAnimationFrame(frame);
  });
}

/** Número que conta até `to` quando entra na janela (CountUp). Sem movimento, mostra o valor final. */
export function CountUp(props: { to: number; duration?: number }) {
  const [value, setValue] = createSignal(reducedMotion() ? props.to : 0);
  let el: HTMLSpanElement | undefined;
  let started = false;
  let frame = 0;
  const run = (from: number) => {
    const to = props.to;
    const duration = props.duration ?? 900;
    const t0 = performance.now();
    cancelAnimationFrame(frame);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      setValue(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  onMount(() => {
    if (reducedMotion() || !el) return;
    const io = new IntersectionObserver((entries) => {
      if (!started && entries.some((e) => e.isIntersecting)) {
        started = true;
        run(0);
        io.disconnect();
      }
    });
    io.observe(el);
    onCleanup(() => io.disconnect());
  });
  createEffect(
    on(
      () => props.to,
      (to) => {
        if (reducedMotion()) setValue(to);
        else if (started) run(value());
      },
      { defer: true },
    ),
  );
  onCleanup(() => cancelAnimationFrame(frame));
  return (
    <span ref={el} class="num" aria-label={String(props.to)}>
      {value()}
    </span>
  );
}

/** Título em que cada palavra entra com desfoque, em sequência (BlurText). A palavra `em` vai em itálico serifado. */
export function BlurTitle(props: { before: string; em: string; after: string; id?: string }) {
  const words = (text: string) => text.split(" ").filter(Boolean);
  let order = 0;
  const word = (w: string, em: boolean) => (
    <>
      <span class={em ? "blur-word em" : "blur-word"} style={{ "--w": order++ }} aria-hidden="true">
        {w}
      </span>{" "}
    </>
  );
  return (
    <h1 id={props.id} aria-label={`${props.before} ${props.em} ${props.after}`}>
      {words(props.before).map((w) => word(w, false))}
      {words(props.em).map((w) => word(w, true))}
      {words(props.after).map((w) => word(w, false))}
    </h1>
  );
}
