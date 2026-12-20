import type { Component } from "solid-js";
import Ban from "lucide-solid/icons/ban";
import BadgeCheck from "lucide-solid/icons/badge-check";
import CircleCheck from "lucide-solid/icons/circle-check";
import Clock from "lucide-solid/icons/clock";
import UserX from "lucide-solid/icons/user-x";

export const statusLabel: Record<string, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  atendido: "Atendido",
  faltou: "Faltou",
  cancelado: "Cancelado",
  aberta: "Aberta",
  vencida: "Vencida",
  recebida: "Recebida",
  glosada: "Glosada",
  glosa_parcial: "Glosa parcial",
};

/** Estados de consulta, na ordem em que aparecem na legenda da agenda. */
export const APPOINTMENT_STATES = ["agendado", "confirmado", "atendido", "faltou", "cancelado"] as const;

const icons: Record<string, Component<{ size?: number; "aria-hidden"?: "true" }>> = {
  agendado: Clock,
  confirmado: BadgeCheck,
  atendido: CircleCheck,
  faltou: UserX,
  cancelado: Ban,
};

/** Ícone do estado: o formato, não só a cor, diz o que aconteceu com a consulta. */
export function StatusIcon(props: { status: string; size?: number }) {
  const Icon = icons[props.status] ?? Clock;
  return <Icon size={props.size ?? 13} aria-hidden="true" />;
}
