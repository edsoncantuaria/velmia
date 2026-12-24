import { translateError } from "./error-i18n";
import { locale, tr } from "./lang";
import { maskMoney } from "./masks";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  }).catch(() => {
    throw new ApiError(
      tr(
        "Sem conexão com o servidor. Confira a internet; o que foi digitado continua na tela.",
        "No connection to the server. Check the internet; what you typed stays on screen.",
        "Sin conexión con el servidor. Revise internet; lo escrito sigue en pantalla.",
      ),
      0,
    );
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok)
    throw new ApiError(
      data.error
        ? translateError(data.error)
        : tr("Algo falhou. Tente de novo.", "Something failed. Try again.", "Algo falló. Intente de nuevo."),
      res.status,
    );
  return data;
}
export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const put = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });
export const brl = (cents: number) =>
  (cents / 100).toLocaleString(locale(), { style: "currency", currency: "BRL" });
export const parseMoney = (value: string) =>
  Math.round(Number(value.replace(/\./g, "").replace(",", ".")) * 100) || 0;
export const moneyInput = (cents: number) => maskMoney((cents / 100).toFixed(2).replace(".", ","));
export const fmtDay = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
export const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
