import { createEffect, createSignal, For, on, onCleanup, onMount, Show, type JSX } from "solid-js";
import { createMorph, type Morph } from "morphicons/dom";
import { fmtDay } from "./api";

/** Chevron de estado (fechado/aberto) com morph de mola; respeita o reduced-motion do sistema. */
export function StateChevron(props: { open: boolean; class?: string }) {
  let path: SVGPathElement | undefined;
  let morph: Morph | undefined;
  onMount(() => {
    if (path) {
      morph = createMorph(path, props.open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6", {
        reducedMotion: "user",
        strokeWidth: 2,
      });
    }
  });
  createEffect(
    on(
      () => props.open,
      (open) => morph?.morphTo(open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"),
      { defer: true },
    ),
  );
  onCleanup(() => morph?.destroy());
  return (
    <svg
      class={props.class}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      style="display:block;flex:none"
      aria-hidden="true"
    >
      <path ref={path} d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function Logo() {
  return (
    <span class="logo" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6" />
        <polyline
          points="5,12 9,12 11,7 14,16 16,12 19,12"
          stroke="currentColor"
          stroke-width="1.6"
          fill="none"
          stroke-linejoin="round"
        />
      </svg>
    </span>
  );
}

export function Info(props: { text: string }) {
  const [open, setOpen] = createSignal(false);
  return (
    <span class="info">
      <button
        type="button"
        class="info-btn"
        aria-label="Explicação"
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
      >
        ⓘ
      </button>
      <Show when={open()}>
        <span class="info-pop" role="note">
          {props.text}
        </span>
      </Show>
    </span>
  );
}

export interface Option {
  value: string;
  label: string;
}
export function Picker(props: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const current = () =>
    props.options.find((o) => o.value === props.value)?.label ?? props.placeholder ?? "Escolha";
  return (
    <label class="field">
      <span>{props.label}</span>
      <span class="picker">
        <button
          type="button"
          class="picker-btn"
          aria-haspopup="listbox"
          aria-expanded={open()}
          onClick={() => setOpen(!open())}
        >
          <span>{current()}</span>
          <StateChevron open={open()} />
        </button>
        <Show when={open()}>
          <span class="picker-menu" role="listbox">
            <For each={props.options}>
              {(option) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={option.value === props.value}
                  class={option.value === props.value ? "picker-item active" : "picker-item"}
                  onClick={() => {
                    props.onChange(option.value);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              )}
            </For>
          </span>
        </Show>
      </span>
    </label>
  );
}

export function DateField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = createSignal(false);
  const base = () => {
    const d = props.value ? new Date(`${props.value}T12:00:00`) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  };
  const [cursor, setCursor] = createSignal(base());
  const days = () => {
    const first = cursor();
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  };
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const monthName = () => cursor().toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const move = (delta: number) => {
    const d = new Date(cursor());
    d.setMonth(d.getMonth() + delta);
    setCursor(d);
  };
  return (
    <label class="field">
      <span>{props.label}</span>
      <span class="picker">
        <button
          type="button"
          class="picker-btn"
          aria-haspopup="dialog"
          aria-expanded={open()}
          onClick={() => {
            setCursor(base());
            setOpen(!open());
          }}
        >
          <span>{props.value ? fmtDay(props.value) : "Escolha o dia"}</span>
          <StateChevron open={open()} />
        </button>
        <Show when={open()}>
          <span class="calendar" role="dialog" aria-label={props.label}>
            <span class="calendar-head">
              <button type="button" aria-label="Mês anterior" onClick={() => move(-1)}>
                ‹
              </button>
              <strong>{monthName()}</strong>
              <button type="button" aria-label="Próximo mês" onClick={() => move(1)}>
                ›
              </button>
            </span>
            <span class="calendar-grid">
              <For each={["D", "S", "T", "Q", "Q", "S", "S"]}>{(d) => <em>{d}</em>}</For>
              <For each={days()}>
                {(d) => (
                  <button
                    type="button"
                    class={`cal-day${iso(d) === props.value ? " active" : ""}${d.getMonth() !== cursor().getMonth() ? " dim" : ""}`}
                    onClick={() => {
                      props.onChange(iso(d));
                      setOpen(false);
                    }}
                  >
                    {d.getDate()}
                  </button>
                )}
              </For>
            </span>
          </span>
        </Show>
      </span>
    </label>
  );
}

export function PhotoField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onError: (m: string) => void;
}) {
  let input: HTMLInputElement | undefined;
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      props.onError("Foto aceita em PNG, JPEG ou WebP.");
      return;
    }
    if (file.size > 1_000_000) {
      props.onError("A foto precisa ter no máximo 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => props.onChange(String(reader.result));
    reader.readAsDataURL(file);
  };
  return (
    <div class="field">
      <span>{props.label}</span>
      <div class="photo-field">
        <Show
          when={props.value}
          fallback={
            <span class="avatar empty" aria-hidden="true">
              —
            </span>
          }
        >
          <img class="avatar" src={props.value} alt="Foto escolhida" />
        </Show>
        <button type="button" class="btn ghost" onClick={() => input?.click()}>
          {props.value ? "Trocar foto" : "Escolher foto"}
        </button>
        <Show when={props.value}>
          <button type="button" class="btn ghost danger" onClick={() => props.onChange("")}>
            Remover
          </button>
        </Show>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          aria-label={props.label}
          onChange={(e) => pick(e.currentTarget.files?.[0])}
        />
      </div>
    </div>
  );
}

export function Avatar(props: { photo: string; name: string }) {
  const initials = () =>
    props.name
      .replace(/^(Dra?\.?)\s+/i, "")
      .split(" ")
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase();
  return (
    <Show
      when={props.photo}
      fallback={
        <span class="avatar sm empty" aria-hidden="true">
          {initials()}
        </span>
      }
    >
      <img class="avatar sm" src={props.photo} alt="" />
    </Show>
  );
}

export function Modal(props: { heading: string; onClose: () => void; children: JSX.Element }) {
  return (
    <div class="overlay" role="presentation" onClick={props.onClose}>
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-label={props.heading}
        onClick={(e) => e.stopPropagation()}
      >
        <div class="modal-head">
          <h2>{props.heading}</h2>
          <button type="button" class="icon-btn" aria-label="Fechar" onClick={props.onClose}>
            ×
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function StatusDot(props: { status: string; label: string }) {
  return (
    <span class="chip">
      <span class={`dot dot-${props.status}`} aria-hidden="true" />
      {props.label}
    </span>
  );
}

export interface RowMenuItem {
  label: string;
  onClick: () => void;
}

export function RowMenu(props: { label: string; items: RowMenuItem[] }) {
  const [open, setOpen] = createSignal(false);
  const [pos, setPos] = createSignal<{ top: number; right: number }>({ top: 0, right: 0 });
  let wrap: HTMLSpanElement | undefined;

  createEffect(() => {
    if (!open()) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrap && !wrap.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    onCleanup(() => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    });
  });

  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    if (open()) {
      setOpen(false);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const estHeight = props.items.length * 38 + 12;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < estHeight && rect.top > estHeight ? rect.top - estHeight - 4 : rect.bottom + 4;
    setPos({ top, right: Math.max(8, window.innerWidth - rect.right) });
    setOpen(true);
  };

  return (
    <span class="row-menu" ref={wrap}>
      <button
        type="button"
        class="row-menu-btn"
        aria-haspopup="menu"
        aria-expanded={open()}
        aria-label={props.label}
        onClick={toggle}
      >
        …
      </button>
      <Show when={open()}>
        <span class="row-menu-pop" role="menu" style={{ top: `${pos().top}px`, right: `${pos().right}px` }}>
          <For each={props.items}>
            {(item) => (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            )}
          </For>
        </span>
      </Show>
    </span>
  );
}
