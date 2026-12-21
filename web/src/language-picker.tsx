import { createSignal, For, onCleanup, Show } from "solid-js";
import { StateChevron } from "./ui";
import flagBr from "./assets/flags/br.svg";
import flagUs from "./assets/flags/us.svg";
import flagEs from "./assets/flags/es.svg";

const OPTIONS = [
  { value: "pt", code: "PT", name: "Português (Brasil)", flag: flagBr },
  { value: "en", code: "EN", name: "English (United States)", flag: flagUs },
  { value: "es", code: "ES", name: "Español (España)", flag: flagEs },
];

export function LanguagePicker(props: { value: string; label: string; onChange: (v: string) => void }) {
  const [open, setOpen] = createSignal(false);
  let rootEl: HTMLDivElement | undefined;
  const current = () => OPTIONS.find((o) => o.value === props.value) ?? OPTIONS[0];
  const closeOutside = (e: MouseEvent) => {
    if (rootEl && !rootEl.contains(e.target as Node)) setOpen(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
  };
  document.addEventListener("mousedown", closeOutside);
  document.addEventListener("keydown", onKey);
  onCleanup(() => {
    document.removeEventListener("mousedown", closeOutside);
    document.removeEventListener("keydown", onKey);
  });
  return (
    <div class="lang-picker" ref={rootEl}>
      <button
        type="button"
        class="lang-btn"
        aria-label={`${props.label}: ${current().name}`}
        data-tip={current().name}
        aria-haspopup="listbox"
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
      >
        <img class="lang-flag" src={current().flag} alt="" aria-hidden="true" />
        <span>{current().code}</span>
        <StateChevron open={open()} class="lang-chev" />
      </button>
      <Show when={open()}>
        <div class="lang-menu" role="listbox" aria-label={props.label}>
          <For each={OPTIONS}>
            {(o) => (
              <button
                type="button"
                role="option"
                aria-selected={o.value === props.value}
                aria-label={o.name}
                data-tip={o.name}
                class={o.value === props.value ? "lang-opt active" : "lang-opt"}
                onClick={() => {
                  props.onChange(o.value);
                  setOpen(false);
                }}
              >
                <img class="lang-flag" src={o.flag} alt="" aria-hidden="true" />
                <span>{o.code}</span>
                <Show when={o.value === props.value}>
                  <span aria-hidden="true" class="lang-check">
                    ✓
                  </span>
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
