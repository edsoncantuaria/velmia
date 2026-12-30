import {
  createContext,
  createEffect,
  createSignal,
  createUniqueId,
  For,
  onCleanup,
  onMount,
  Show,
  useContext,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import Plus from "lucide-solid/icons/plus";
import ChevronDown from "lucide-solid/icons/chevron-down";
import HeartPulse from "lucide-solid/icons/heart-pulse";
import ChevronLeft from "lucide-solid/icons/chevron-left";
import ChevronRight from "lucide-solid/icons/chevron-right";
import InfoIcon from "lucide-solid/icons/info";
import Ellipsis from "lucide-solid/icons/ellipsis";
import X from "lucide-solid/icons/x";
import { fmtDay } from "./api";
import { reducedMotion } from "./landing-motion";
import { locale, tr } from "./lang";
import { useDismiss } from "./layers";
import { maskDate, parseDate } from "./masks";
import { placePopup } from "./popup";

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
  let root: HTMLSpanElement | undefined;
  useDismiss(
    open,
    () => setOpen(false),
    () => [root],
  );
  return (
    <span class="info" ref={root}>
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
  /** Cadastro que alimenta a lista: CTA no menu e, sem item nenhum, abaixo do campo. */
  create?: { label: string; hint: string; missing: boolean; onCreate: () => void };
}) {
  const [open, setOpen] = createSignal(false);
  const [filter, setFilter] = createSignal("");
  const errorId = createUniqueId();
  const captionId = createUniqueId();
  const valueId = createUniqueId();
  let root: HTMLDivElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  useDismiss(
    open,
    () => setOpen(false),
    () => [root],
  );
  const startCreate = () => {
    setOpen(false);
    // O foco volta ao campo quando o modal fechar.
    trigger?.focus();
    props.create?.onCreate();
  };
  const searchable = () => props.options.length > 8;
  const shown = () => {
    const text = filter().trim().toLowerCase();
    return text ? props.options.filter((o) => o.label.toLowerCase().includes(text)) : props.options;
  };
  const current = () =>
    props.options.find((o) => o.value === props.value)?.label ??
    props.placeholder ??
    tr("Escolha", "Choose", "Elija");
  return (
    <div class="field" ref={root}>
      <span id={captionId} onClick={() => trigger?.focus()}>
        {props.label}
      </span>
      <span class="picker">
        <button
          ref={trigger}
          type="button"
          class="picker-btn"
          aria-haspopup="listbox"
          aria-expanded={open()}
          aria-labelledby={`${captionId} ${valueId}`}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
          onClick={() => {
            setFilter("");
            setOpen(!open());
          }}
        >
          <span id={valueId}>{current()}</span>
          <StateChevron open={open()} />
        </button>
        <Show when={open()}>
          <span
            class="picker-menu"
            ref={(menu) => queueMicrotask(() => trigger && placePopup(trigger, menu, 280))}
          >
            <Show when={searchable()}>
              <input
                type="search"
                class="picker-search"
                autocomplete="off"
                placeholder={tr("Buscar na lista", "Search the list", "Buscar en la lista")}
                aria-label={tr("Buscar na lista", "Search the list", "Buscar en la lista")}
                value={filter()}
                onInput={(e) => setFilter(e.currentTarget.value)}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              />
              <Show when={!shown().length}>
                <span class="picker-none">
                  {tr("Nada encontrado.", "Nothing found.", "Nada encontrado.")}
                </span>
              </Show>
            </Show>
            <Show when={props.create?.missing}>
              <span class="picker-none">{props.create!.hint}</span>
            </Show>
            <span class="picker-list" role="listbox" aria-labelledby={captionId}>
              <For each={shown()}>
                {(option) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.value === props.value}
                    class={option.value === props.value ? "picker-item active" : "picker-item"}
                    onClick={() => {
                      props.onChange(option.value);
                      setOpen(false);
                      trigger?.focus();
                    }}
                  >
                    {option.label}
                  </button>
                )}
              </For>
            </span>
            <Show when={props.create}>
              <button type="button" class="picker-item picker-new" onClick={startCreate}>
                <Plus size={14} aria-hidden="true" />
                {props.create!.label}
              </button>
            </Show>
          </span>
        </Show>
      </span>
      <Show when={props.create?.missing}>
        <button type="button" class="picker-cta" onClick={startCreate}>
          <Plus size={14} aria-hidden="true" />
          {props.create!.label}
        </button>
      </Show>
      <FieldError id={errorId} message={props.error} />
    </div>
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
  const [typed, setTyped] = createSignal("");
  let root: HTMLLabelElement | undefined;
  let dayButton: HTMLButtonElement | undefined;
  useDismiss(
    open,
    () => setOpen(false),
    () => [root],
  );
  const type = (input: HTMLInputElement) => {
    const text = maskDate(input.value);
    input.value = text;
    setTyped(text);
    const value = parseDate(text);
    if (!value) return;
    props.onChange(value);
    setCursor(new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1));
  };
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
    <label class="field" ref={root}>
      <span>{props.label}</span>
      <span class="picker">
        <button
          ref={dayButton}
          type="button"
          class="picker-btn"
          aria-haspopup="dialog"
          aria-expanded={open()}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
          onClick={() => {
            setCursor(base());
            setTyped("");
            setOpen(!open());
          }}
        >
          <span>{props.value ? fmtDay(props.value) : tr("Escolha o dia", "Pick a day", "Elija el día")}</span>
          <StateChevron open={open()} />
        </button>
        <Show when={open()}>
          <span
            class="calendar"
            role="dialog"
            aria-label={props.label}
            ref={(panel) => queueMicrotask(() => dayButton && placePopup(dayButton, panel, 400))}
            onClick={(e) => e.preventDefault()}
          >
            <input
              class="date-typed"
              inputMode="numeric"
              placeholder={tr("dd/mm/aaaa", "dd/mm/yyyy", "dd/mm/aaaa")}
              aria-label={tr("Digitar a data", "Type the date", "Escribir la fecha")}
              aria-invalid={typed().length === 10 && !parseDate(typed()) ? "true" : undefined}
              value={typed()}
              onInput={(e) => type(e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && parseDate(typed())) {
                  e.preventDefault();
                  setOpen(false);
                }
              }}
            />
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
    reader.onerror = () =>
      props.onError(
        tr("Não foi possível ler o arquivo.", "Could not read the file.", "No se pudo leer el archivo."),
      );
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
          onChange={(e) => {
            pick(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }}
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

/** Fecha o modal com a animação de saída; só então chama quem desmonta. */
const ModalDismiss = createContext<(close: () => void) => void>((close) => close());
export const useModalDismiss = () => useContext(ModalDismiss);
const EXIT_MS = 180;

let openModals = 0;
const FOCUSABLE = "button:not(:disabled), input:not([type=file]), textarea, a[href]";

export function CancelButton(props: { onCancel: () => void; autofocus?: boolean; children: JSX.Element }) {
  const dismiss = useModalDismiss();
  return (
    <button
      type="button"
      class="btn ghost"
      data-autofocus={props.autofocus ? "" : undefined}
      onClick={() => dismiss(props.onCancel)}
    >
      {props.children}
    </button>
  );
}

export function Modal(props: {
  heading: string;
  onClose: () => void;
  children: JSX.Element;
  role?: "dialog" | "alertdialog";
}) {
  let dialog: HTMLDivElement | undefined;
  let pressedOutside = false;
  const previous = document.activeElement as HTMLElement | null;
  const [closing, setClosing] = createSignal(false);
  let exit: number | undefined;
  const dismiss = (close: () => void) => {
    if (closing()) return;
    if (reducedMotion()) return close();
    setClosing(true);
    exit = window.setTimeout(() => {
      close();
      setClosing(false);
    }, EXIT_MS);
  };
  const closeSelf = () => dismiss(props.onClose);
  onCleanup(() => window.clearTimeout(exit));
  useDismiss(() => true, closeSelf);
  openModals++;
  document.documentElement.classList.add("modal-open");
  onMount(() => (dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog)?.focus());
  onCleanup(() => {
    if (--openModals === 0) document.documentElement.classList.remove("modal-open");
    if (previous?.isConnected) previous.focus();
  });
  const trapTab = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !dialog) return;
    // Modal sobre modal: só a camada de cima cuida do Tab.
    e.stopPropagation();
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const edge = e.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement !== edge && document.activeElement !== dialog) return;
    e.preventDefault();
    (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
  };
  return (
    <Portal>
      <div
        class={closing() ? "overlay closing" : "overlay"}
        aria-hidden={closing() ? "true" : undefined}
        role="presentation"
        onPointerDown={(e) => (pressedOutside = e.target === e.currentTarget)}
        onClick={() => {
          // Arrastar uma seleção de texto para fora não descarta o formulário.
          if (pressedOutside) closeSelf();
        }}
      >
        <div
          ref={dialog}
          class="modal"
          tabindex="-1"
          role={props.role ?? "dialog"}
          aria-modal="true"
          aria-label={props.heading}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={trapTab}
        >
          <div class="modal-head">
            <h2>{props.heading}</h2>
            <button
              type="button"
              class="icon-btn"
              aria-label={tr("Fechar", "Close", "Cerrar")}
              onClick={closeSelf}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <ModalDismiss.Provider value={dismiss}>{props.children}</ModalDismiss.Provider>
        </div>
      </div>
    </Portal>
  );
}

/** Confirmação no visual do sistema (nunca confirm() nativo): diz o que acontece e separa o tom de perigo. */
export function ConfirmModal(props: {
  heading: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, guard] = useBusy();
  const confirm = guard(async () => {
    await props.onConfirm();
  });
  return (
    <Modal heading={props.heading} onClose={props.onClose} role="alertdialog">
      <p class="confirm-text">{props.message}</p>
      <div class="modal-actions">
        <CancelButton autofocus onCancel={props.onClose}>
          {tr("Voltar", "Go back", "Volver")}
        </CancelButton>
        <button
          type="button"
          class={props.danger ? "btn primary danger" : "btn primary"}
          disabled={busy()}
          onClick={confirm}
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

  useDismiss(
    open,
    () => setOpen(false),
    () => [wrap],
  );
  createEffect(() => {
    if (!open()) return;
    // O scroll que o próprio toque provoca (alinhar a tabela ao botão) não deve fechar o menu recém-aberto.
    const openedAt = performance.now();
    const onScroll = () => {
      if (performance.now() - openedAt > 250) setOpen(false);
    };
    window.addEventListener("scroll", onScroll, true);
    onCleanup(() => {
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
