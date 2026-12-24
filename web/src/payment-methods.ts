import { tr } from "./lang";

export const methodOptions = () => [
  { value: "", label: tr("Não informado", "Not informed", "No informado") },
  { value: "dinheiro", label: tr("Dinheiro", "Cash", "Efectivo") },
  { value: "pix", label: "Pix" },
  { value: "credito", label: tr("Cartão de crédito", "Credit card", "Tarjeta de crédito") },
  { value: "debito", label: tr("Cartão de débito", "Debit card", "Tarjeta de débito") },
  { value: "transferencia", label: tr("Transferência", "Bank transfer", "Transferencia") },
];
export const methodLabel = (value: string) =>
  value ? (methodOptions().find((m) => m.value === value)?.label ?? value) : "";
