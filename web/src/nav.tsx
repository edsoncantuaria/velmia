import { createEffect, on, createSignal, For, onCleanup, onMount, Show, type Component } from "solid-js";
import DoorOpen from "lucide-solid/icons/door-open";
import CalendarDays from "lucide-solid/icons/calendar-days";
import ChartColumn from "lucide-solid/icons/chart-column";
import Ellipsis from "lucide-solid/icons/ellipsis";
import FileText from "lucide-solid/icons/file-text";
import Receipt from "lucide-solid/icons/receipt";
import ShieldCheck from "lucide-solid/icons/shield-check";
import Users from "lucide-solid/icons/users";
import { t, type Key, type Lang } from "./i18n";
import { useDismiss } from "./layers";
import { AccountMenu, type AccountMenuProps } from "./account-menu";
import { Logo } from "./ui";

/** "plan" não está na navegação: abre pelo menu da conta. */
export type View = "agenda" | "patients" | "team" | "records" | "insurances" | "billing" | "report" | "plan";
type IconType = Component<{ size?: number; "stroke-width"?: number; "aria-hidden"?: "true" }>;
export const NAV: { view: View; key: Key; icon: IconType; group: number }[] = [
  { view: "agenda", key: "agenda", icon: CalendarDays, group: 0 },
  { view: "patients", key: "patients", icon: Users, group: 0 },
  { view: "team", key: "team", icon: DoorOpen, group: 0 },
  { view: "records", key: "records", icon: FileText, group: 1 },
  { view: "insurances", key: "insurances", icon: ShieldCheck, group: 2 },
  { view: "billing", key: "billing", icon: Receipt, group: 2 },
  { view: "report", key: "report", icon: ChartColumn, group: 2 },
];

interface NavProps {
  lang: Lang;
  view: View;
  go: (view: View) => void;
}

/** Rail estreito em sálvia: ícone + rótulo curto por destino, grupos separados por fio. */
export function Rail(props: NavProps & { menu: AccountMenuProps }) {
  let nav: HTMLElement | undefined;
  const [pill, setPill] = createSignal({ y: 0, h: 0 });
  const [ready, setReady] = createSignal(false);
  const place = () => {
    const el = nav?.querySelector<HTMLElement>(".rail-item.active");
    setPill(el ? { y: el.offsetTop, h: el.offsetHeight } : { y: 0, h: 0 });
  };
  createEffect(on(() => props.view, place));
  onMount(() => {
    place();
    // Só habilita a transição depois do primeiro posicionamento (sem deslize no carregamento).
    requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(place);
    if (nav) ro.observe(nav);
    void document.fonts?.ready.then(place);
    onCleanup(() => ro.disconnect());
  });
  return (
    <aside class="rail">
      <button type="button" class="rail-brand" aria-label="Velmia" onClick={() => props.go("agenda")}>
        <Logo />
      </button>
      <nav aria-label={t(props.lang, "mainNav")} ref={nav}>
        <span
          class={ready() ? "rail-pill ready" : "rail-pill"}
          aria-hidden="true"
          style={{ height: `${pill().h}px`, transform: `translateY(${pill().y}px)` }}
        />
        <For each={NAV}>
          {(item, i) => (
            <>
              <Show when={i() > 0 && NAV[i() - 1].group !== item.group}>
                <hr class="rail-sep" />
              </Show>
              <button
                type="button"
                class={props.view === item.view ? "rail-item active" : "rail-item"}
                aria-current={props.view === item.view ? "page" : undefined}
                onClick={() => props.go(item.view)}
              >
                <span class="rail-icon">
                  <item.icon size={20} stroke-width={1.75} aria-hidden="true" />
                </span>
                <span class="rail-label">{t(props.lang, item.key)}</span>
              </button>
            </>
          )}
        </For>
      </nav>
      <AccountMenu {...props.menu} />
    </aside>
  );
}

/** Barra inferior do celular (quatro destinos + Mais) e a folha com o restante. */
export function BottomNav(props: NavProps) {
  const [moreOpen, setMoreOpen] = createSignal(false);
  let sheet: HTMLDivElement | undefined;
  let toggle: HTMLButtonElement | undefined;
  useDismiss(
    moreOpen,
    () => setMoreOpen(false),
    () => [sheet, toggle],
  );
  const go = (view: View) => {
    setMoreOpen(false);
    props.go(view);
  };
  return (
    <>
      <nav class="bottom-bar" aria-label={t(props.lang, "mainNav")}>
        <For each={NAV.slice(0, 4)}>
          {(item) => (
            <button
              type="button"
              class={props.view === item.view ? "bottom-item active" : "bottom-item"}
              aria-current={props.view === item.view ? "page" : undefined}
              onClick={() => go(item.view)}
            >
              <item.icon size={20} stroke-width={1.75} aria-hidden="true" />
              {t(props.lang, item.key)}
            </button>
          )}
        </For>
        <button
          ref={toggle}
          type="button"
          class="bottom-item"
          aria-expanded={moreOpen()}
          onClick={() => setMoreOpen(!moreOpen())}
        >
          <Ellipsis size={20} stroke-width={1.75} aria-hidden="true" />
          {t(props.lang, "more")}
        </button>
      </nav>
      <Show when={moreOpen()}>
        <div class="more-sheet" ref={sheet}>
          <For each={NAV.slice(4)}>
            {(item) => (
              <button
                type="button"
                class={props.view === item.view ? "more-item active" : "more-item"}
                onClick={() => go(item.view)}
              >
                <item.icon size={18} stroke-width={1.75} aria-hidden="true" />
                {t(props.lang, item.key)}
              </button>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}
