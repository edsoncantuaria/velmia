import { createUniqueId, For, type JSX } from "solid-js";

export interface TabItem<K extends string> {
  key: K;
  label: string;
}

/** Abas de foco único: setas, Home e End navegam; só o painel ativo existe na tela. */
export function Tabs<K extends string>(props: {
  label: string;
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  children: JSX.Element;
}) {
  const base = createUniqueId();
  let list: HTMLDivElement | undefined;
  const move = (e: KeyboardEvent) => {
    const at = props.items.findIndex((item) => item.key === props.active);
    const last = props.items.length - 1;
    const next =
      e.key === "ArrowRight"
        ? (at + 1) % props.items.length
        : e.key === "ArrowLeft"
          ? (at + last) % props.items.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : -1;
    if (next < 0) return;
    e.preventDefault();
    props.onChange(props.items[next].key);
    list?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  return (
    <>
      <div ref={list} class="tabs" role="tablist" aria-label={props.label} onKeyDown={move}>
        <For each={props.items}>
          {(item) => (
            <button
              type="button"
              role="tab"
              id={`${base}-${item.key}`}
              class="tab"
              aria-selected={props.active === item.key}
              aria-controls={`${base}-panel`}
              tabindex={props.active === item.key ? 0 : -1}
              onClick={() => props.onChange(item.key)}
            >
              {item.label}
            </button>
          )}
        </For>
      </div>
      <div role="tabpanel" class="tab-panel" id={`${base}-panel`} aria-labelledby={`${base}-${props.active}`}>
        {props.children}
      </div>
    </>
  );
}
