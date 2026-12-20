import type { Component } from "solid-js";
import Ban from "lucide-solid/icons/ban";
import BadgeCheck from "lucide-solid/icons/badge-check";
import CircleCheck from "lucide-solid/icons/circle-check";
import Clock from "lucide-solid/icons/clock";
import UserX from "lucide-solid/icons/user-x";
import { tr } from "./lang";

const STATUS_TEXT: Record<string, [string, string, string]> = {
  agendado: ["Agendado", "Scheduled", "Agendado"],
  confirmado: ["Confirmado", "Confirmed", "Confirmado"],
  atendido: ["Atendido", "Seen", "Atendido"],
  faltou: ["Faltou", "No-show", "No asistió"],
  cancelado: ["Cancelado", "Canceled", "Cancelado"],
  aberta: ["Aberta", "Open", "Abierta"],
  vencida: ["Vencida", "Overdue", "Vencida"],
  recebida: ["Recebida", "Received", "Recibida"],
  glosada: ["Glosada", "Denied", "Glosada"],
  glosa_parcial: ["Glosa parcial", "Partly denied", "Glosa parcial"],
  cancelada: ["Cancelada", "Canceled", "Cancelada"],
  em_recurso: ["Em recurso", "Under appeal", "En recurso"],
  revertida: ["Revertida", "Reversed", "Revertida"],
  mantida: ["Mantida", "Upheld", "Mantenida"],
  pending: ["Aguardando", "Pending", "Pendiente"],
  paid: ["Paga", "Paid", "Pagada"],
  canceled: ["Cancelada", "Canceled", "Cancelada"],
  failed: ["Falhou", "Failed", "Fallida"],
};

/** Rótulo do estado no idioma atual; cada leitura consulta o sinal de idioma, então a tela reage. */
export const statusLabel: Record<string, string> = new Proxy({} as Record<string, string>, {
  get: (_target, key) => {
    const row = STATUS_TEXT[String(key)];
    return row ? tr(row[0], row[1], row[2]) : String(key);
  },
});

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
