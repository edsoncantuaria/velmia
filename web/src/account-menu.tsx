import { createSignal, Show } from "solid-js";
import CreditCard from "lucide-solid/icons/credit-card";
import LogOut from "lucide-solid/icons/log-out";
import UserRound from "lucide-solid/icons/user-round";
import { t, type Lang } from "./i18n";
import { tr } from "./lang";
import { LanguagePicker } from "./language-picker";
import { useDismiss } from "./layers";
import { Avatar } from "./ui";

export interface AccountMenuProps {
  lang: Lang;
  name: string;
  email: string;
  clinic: string;
  /** Pendência do plano (ex.: limite atingido); vazio quando não há. */
  planAlert: string;
  changeLang: (v: string) => void;
  openPlan: () => void;
  account: () => void;
  logout: () => void;
}

/** Menu da conta no avatar: plano e cobrança, dados da conta, idioma e sair. */
export function AccountMenu(props: AccountMenuProps) {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  const close = () => {
    // Fechando por Esc com o foco no menu, ele volta ao avatar.
    if (root?.contains(document.activeElement)) trigger?.focus();
    setOpen(false);
  };
  useDismiss(open, close, () => [root]);
  const pick = (action: () => void) => {
    close();
    action();
  };
  const label = () =>
    [
      `${tr("Menu da conta", "Account menu", "Menú de la cuenta")}: ${props.name}`,
      props.clinic,
      props.planAlert,
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div class="user-menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        class="user-btn"
        aria-haspopup="menu"
        aria-expanded={open()}
        aria-label={label()}
        onClick={() => setOpen(!open())}
      >
        <Avatar photo="" name={props.name} />
        <Show when={props.planAlert}>
          <span class="user-dot" aria-hidden="true" />
        </Show>
      </button>
      <Show when={open()}>
        <div class="user-pop" role="menu">
          <p class="user-id">
            <strong>{props.name}</strong>
            <small>{props.email}</small>
            <small>{props.clinic}</small>
          </p>
          <button type="button" role="menuitem" class="user-item" onClick={() => pick(props.openPlan)}>
            <CreditCard size={15} aria-hidden="true" />
            {t(props.lang, "plan")}
            <Show when={props.planAlert}>
              <span class="user-alert">{props.planAlert}</span>
            </Show>
          </button>
          <button type="button" role="menuitem" class="user-item" onClick={() => pick(props.account)}>
            <UserRound size={15} aria-hidden="true" />
            {tr("Minha conta", "My account", "Mi cuenta")}
          </button>
          <LanguagePicker label={t(props.lang, "language")} value={props.lang} onChange={props.changeLang} />
          <button type="button" role="menuitem" class="user-item" onClick={props.logout}>
            <LogOut size={15} aria-hidden="true" />
            {t(props.lang, "logout")}
          </button>
        </div>
      </Show>
    </div>
  );
}
