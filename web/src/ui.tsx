import { createEffect, createSignal, createUniqueId, For, onCleanup, Show, type JSX } from "solid-js";
import ChevronDown from "lucide-solid/icons/chevron-down";
import HeartPulse from "lucide-solid/icons/heart-pulse";
import ChevronLeft from "lucide-solid/icons/chevron-left";
import ChevronRight from "lucide-solid/icons/chevron-right";
import InfoIcon from "lucide-solid/icons/info";
import Ellipsis from "lucide-solid/icons/ellipsis";
import X from "lucide-solid/icons/x";
import { fmtDay } from "./api";
import { locale, tr } from "./lang";

/** Trava de envio: ignora cliques enquanto a ação anterior não terminou e expõe `busy` para desabilitar o botão. */
export function useBusy() {
  const [busy, setBusy] = createSignal(false);
  const guard = (fn: () => Promise<void>) => async () => {
    if (busy()) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  return [busy, guard] as const;
}

/** Chevron de estado: gira 180° com a transição do CSS (.state-chevron), sem biblioteca de morph. */
export function StateChevron(props: { open: boolean; class?: string }) {
  return (
    <ChevronDown
      class={`state-chevron${props.open ? " open" : ""}${props.class ? ` ${props.class}` : ""}`}
      size={14}
      stroke-width={2}
      aria-hidden="true"
    />
  );
}

/** Marca do Velmia: HeartPulse (lucide-solid) em disco sálvia — ícone próprio do produto. */
export function Logo() {
  return (
    <span class="logo" aria-hidden="true">
      <HeartPulse size={20} stroke-width={2} aria-hidden="true" />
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
        aria-label={tr("Explicação", "Explanation", "Explicación")}
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
      >
        <InfoIcon size={15} aria-hidden="true" />
      </button>
      <Show when={open()}>
        <span class="info-pop" role="note">
          {props.text}
        </span>
      </Show>
    </span>
  );
}

/** Mensagem de erro de campo na identidade da casa; some quando o campo volta a ser válido. */
export function FieldError(props: { id?: string; message?: string }) {
  return (
    <Show when={props.message}>
      <span class="field-error" id={props.id} role="alert">
        {props.message}
      </span>
    </Show>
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
  error?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const errorId = createUniqueId();
  const current = () =>
    props.options.find((o) => o.value === props.value)?.label ??
    props.placeholder ??
    tr("Escolha", "Choose", "Elija");
  return (
    <label class="field">
      <span>{props.label}</span>
      <span class="picker">
        <button
          type="button"
          class="picker-btn"
          aria-haspopup="listbox"
          aria-expanded={open()}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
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
      <FieldError id={errorId} message={props.error} />
    </label>
  );
}

export function DateField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const errorId = createUniqueId();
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
  const monthName = () => cursor().toLocaleDateString(locale(), { month: "long", year: "numeric" });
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
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
          onClick={() => {
            setCursor(base());
            setOpen(!open());
          }}
        >
          <span>{props.value ? fmtDay(props.value) : tr("Escolha o dia", "Pick a day", "Elija el día")}</span>
          <StateChevron open={open()} />
        </button>
        <Show when={open()}>
          <span class="calendar" role="dialog" aria-label={props.label}>
            <span class="calendar-head">
              <button
                type="button"
                aria-label={tr("Mês anterior", "Previous month", "Mes anterior")}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <strong>{monthName()}</strong>
              <button
                type="button"
                aria-label={tr("Próximo mês", "Next month", "Mes siguiente")}
                onClick={() => move(1)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </span>
            <span class="calendar-grid">
              <For each={tr("DSTQQSS", "SMTWTFS", "DLMXJVS").split("")}>{(d) => <em>{d}</em>}</For>
              <For each={days()}>
                {(d) => (
                  <button
                    type="button"
                    aria-pressed={iso(d) === props.value}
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
      <FieldError id={errorId} message={props.error} />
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
      props.onError(
        tr(
          "Foto aceita em PNG, JPEG ou WebP.",
          "Photos accepted as PNG, JPEG or WebP.",
          "Foto aceptada en PNG, JPEG o WebP.",
        ),
      );
      return;
    }
    if (file.size > 1_000_000) {
      props.onError(
        tr(
          "A foto precisa ter no máximo 1 MB.",
          "The photo must be 1 MB or smaller.",
          "La foto debe pesar como máximo 1 MB.",
        ),
      );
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
          <img class="avatar" src={props.value} alt={tr("Foto escolhida", "Chosen photo", "Foto elegida")} />
        </Show>
        <button type="button" class="btn ghost" onClick={() => input?.click()}>
          {props.value
            ? tr("Trocar foto", "Replace photo", "Cambiar foto")
            : tr("Escolher foto", "Choose photo", "Elegir foto")}
        </button>
        <Show when={props.value}>
          <button type="button" class="btn ghost danger" onClick={() => props.onChange("")}>
            {tr("Remover", "Remove", "Quitar")}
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

export function Modal(props: {
  heading: string;
  onClose: () => void;
  children: JSX.Element;
  role?: "dialog" | "alertdialog";
}) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") props.onClose();
  };
  document.addEventListener("keydown", onKey);
  onCleanup(() => document.removeEventListener("keydown", onKey));
  return (
    <div class="overlay" role="presentation" onClick={props.onClose}>
      <div
        class="modal"
        role={props.role ?? "dialog"}
        aria-modal="true"
        aria-label={props.heading}
        onClick={(e) => e.stopPropagation()}
      >
        <div class="modal-head">
          <h2>{props.heading}</h2>
          <button
            type="button"
            class="icon-btn"
            aria-label={tr("Fechar", "Close", "Cerrar")}
            onClick={props.onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

/** Confirmação no visual do sistema (nunca confirm() nativo): diz o que acontece e separa o tom de perigo. */
export function ConfirmModal(props: {
  heading: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal heading={props.heading} onClose={props.onClose} role="alertdialog">
      <p class="confirm-text">{props.message}</p>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onClick={props.onClose}>
          {tr("Voltar", "Go back", "Volver")}
        </button>
        <button
          type="button"
          class={props.danger ? "btn primary danger" : "btn primary"}
          onClick={props.onConfirm}
        >
          {props.confirmLabel}
        </button>
      </div>
    </Modal>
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
    // O scroll que o próprio toque provoca (alinhar a tabela ao botão) não deve fechar o menu recém-aberto.
    const openedAt = performance.now();
    const onScroll = () => {
      if (performance.now() - openedAt > 250) setOpen(false);
    };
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
        <Ellipsis size={16} aria-hidden="true" />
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
