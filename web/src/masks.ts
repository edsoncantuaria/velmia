/** Máscaras e conversões de entrada (puras): telefone, CPF, dinheiro e data no formato brasileiro. */
const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** (11) 98765-4321 ou (11) 3456-7890. Aceita colar com +55; número de outro país fica como foi escrito. */
export function maskPhone(raw: string): string {
  const text = raw.trimStart();
  if (text.startsWith("+") && !/^\+\s*55\s*\D*\d/.test(text)) return text.replace(/[^\d+ ()-]/g, "");
  let digits = onlyDigits(text);
  // Valor já mascarado começa com "(": ali "55" é DDD, nunca código do país.
  if (text.startsWith("+") || (!text.startsWith("(") && digits.length >= 12 && digits.startsWith("55")))
    digits = digits.slice(2);
  digits = digits.slice(0, 11);
  if (!digits) return "";
  if (digits.length <= 2) return `(${digits}`;
  const area = `(${digits.slice(0, 2)}) `;
  const rest = digits.slice(2);
  if (rest.length <= 4) return area + rest;
  const head = digits.length === 11 ? 5 : 4;
  return `${area}${rest.slice(0, head)}-${rest.slice(head)}`;
}

/** Telefone já gravado: só reformata quando é claramente brasileiro; o resto não é alterado. */
export function showPhone(stored: string): string {
  if (/[^\d+ ().-]/.test(stored)) return stored;
  const masked = maskPhone(stored);
  const length = onlyDigits(masked).length;
  const foreign = masked.startsWith("+");
  const total = onlyDigits(stored).length;
  const complete = length === 10 || length === 11;
  return !foreign && complete && (total === length || total === length + 2) ? masked : stored;
}

/** Endereço `tel:` só com dígitos; vazio quando não há número discável. */
export function telHref(stored: string): string {
  const digits = onlyDigits(stored);
  if (digits.length < 8) return "";
  if (stored.trim().startsWith("+")) return `tel:+${digits}`;
  return digits.length === 10 || digits.length === 11 ? `tel:+55${digits}` : `tel:${digits}`;
}

export const phoneIncomplete = (value: string) =>
  value !== "" && !value.startsWith("+") && onlyDigits(value).length < 10;

export function maskCpf(raw: string): string {
  const d = onlyDigits(raw).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}
export const showCpf = (stored: string) =>
  /^[\d.\- ]*$/.test(stored) && onlyDigits(stored).length === 11 ? maskCpf(stored) : stored;

export function validCpf(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const check = (size: number) => {
    const sum = [...d.slice(0, size)].reduce((acc, n, i) => acc + Number(n) * (size + 1 - i), 0);
    return ((sum * 10) % 11) % 10 === Number(d[size]);
  };
  return check(9) && check(10);
}

/** Reais com separador de milhar e até duas casas; "250" continua valendo duzentos e cinquenta reais. */
export function maskMoney(raw: string): string {
  const [whole, ...rest] = raw.replace(/[^\d,]/g, "").split(",");
  const integer = whole
    .slice(0, 7)
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (!rest.length) return integer;
  return `${integer || "0"},${rest.join("").slice(0, 2)}`;
}
/** Valor colado: "250.00" usa ponto decimal; "1.250" usa ponto de milhar. */
export const normalizePastedMoney = (raw: string) =>
  raw.includes(",") ? raw : raw.replace(/\.(\d{1,2})$/, ",$1");

export function maskDate(raw: string): string {
  const d = onlyDigits(raw).slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}
/** "31/12/1990" vira "1990-12-31"; data que não existe devolve vazio. */
export function parseDate(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return "";
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), 12);
  const real = date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
  return real && Number(year) >= 1900 && Number(year) <= 2100 ? `${year}-${month}-${day}` : "";
}
