import { createSignal } from "solid-js";
import type { Lang } from "./i18n";

const HTML_LANG: Record<Lang, string> = { pt: "pt-BR", en: "en", es: "es" };
const stored = localStorage.getItem("velmia-lang");
const initial: Lang = stored === "en" || stored === "es" ? stored : "pt";
const [lang, setLangSignal] = createSignal<Lang>(initial);
document.documentElement.lang = HTML_LANG[initial];

export { lang };
export const setLang = (next: Lang) => {
  setLangSignal(next);
  localStorage.setItem("velmia-lang", next);
  document.documentElement.lang = HTML_LANG[next];
};
/** Texto das telas internas no idioma escolhido; lê o sinal, então a tela reage à troca. */
export const tr = (pt: string, en: string, es: string) => ({ pt, en, es })[lang()];
/** Locale de datas e moeda: a moeda é sempre BRL, só o formato muda. */
export const locale = () => ({ pt: "pt-BR", en: "en-US", es: "es-ES" })[lang()];
