import { createSignal, For, Show, type JSX } from "solid-js";
import { fmtDay } from "./api";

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
          <span aria-hidden="true">▾</span>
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
          <span aria-hidden="true">▾</span>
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
      props.onError("Eu aceito foto em PNG, JPEG ou WebP.");
      return;
    }
    if (file.size > 1_000_000) {
      props.onError("Minha foto precisa ter no máximo 1 MB.");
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
          {props.value ? "Eu troco a foto" : "Eu escolho a foto"}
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
