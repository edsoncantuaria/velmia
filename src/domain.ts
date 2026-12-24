import { HttpError } from "./util.js";

export const PLANS = [
  {
    key: "essencial",
    name: "Essencial",
    priceCents: 14900,
    maxProfessionals: 3,
    maxPatients: 500,
  },
  {
    key: "clinica",
    name: "Clínica",
    priceCents: 29900,
    maxProfessionals: 10,
    maxPatients: 3000,
  },
  {
    key: "rede",
    name: "Rede",
    priceCents: 59900,
    maxProfessionals: 40,
    maxPatients: 20000,
  },
] as const;
export type PlanKey = (typeof PLANS)[number]["key"];
export const planOf = (key: string) => PLANS.find((p) => p.key === key) ?? PLANS[0];

export function splitInstallments(amountCents: number, installments: number): number[] {
  if (!Number.isInteger(installments) || installments < 1 || installments > 12)
    throw new HttpError(400, "Parcelamento de 1 a 12 vezes.");
  if (!Number.isInteger(amountCents) || amountCents < 100)
    throw new HttpError(400, "Cobrança a partir de R$ 1,00.");
  const base = Math.floor(amountCents / installments);
  const rest = amountCents - base * installments;
  return Array.from({ length: installments }, (_, i) => base + (i < rest ? 1 : 0));
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  professionalId: string;
  roomId: string;
  status: string;
  fitIn: number;
}
/** Trava de conflito: mesmo profissional ou mesma sala, horário sobreposto.
 *  Encaixe (fitIn) é a exceção explícita registrada por quem agenda. */
export function hasConflict(candidate: Slot, existing: Slot[]): Slot | undefined {
  if (candidate.fitIn) return undefined;
  return existing.find(
    (s) =>
      s.status !== "cancelado" &&
      (s.professionalId === candidate.professionalId || s.roomId === candidate.roomId) &&
      candidate.startsAt < s.endsAt &&
      s.startsAt < candidate.endsAt,
  );
}
export const APPOINTMENT_STATUSES = ["agendado", "confirmado", "atendido", "faltou", "cancelado"] as const;

export const PAYMENT_METHODS = ["", "dinheiro", "pix", "credito", "debito", "transferencia"] as const;

export function billBalance(amountCents: number, paidCents: number, glossedCents: number, canceledAt = "") {
  if (canceledAt) return 0;
  return Math.max(0, amountCents - paidCents - glossedCents);
}
export function billStatus(
  amountCents: number,
  paidCents: number,
  glossedCents: number,
  dueDate: string,
  today: string,
  canceledAt = "",
): string {
  if (canceledAt) return "cancelada";
  if (billBalance(amountCents, paidCents, glossedCents) === 0)
    return glossedCents > 0 && paidCents === 0 ? "glosada" : "recebida";
  if (glossedCents > 0) return "glosa_parcial";
  return dueDate < today ? "vencida" : "aberta";
}
