/** Geometria da grade do dia: faixa de horas e distribuição de consultas sobrepostas (encaixes) em faixas. */
export const PX_PER_MIN = 1.9;
export const SLOT_MIN = 30;

export interface Span {
  id: string;
  start: number;
  end: number;
}
export interface Placed extends Span {
  lane: number;
  lanes: number;
}

const LAST_END = 19 * 60 + 30;
/** Novo fim ao mudar o início: mantém a duração que estava (30 min se era inválida), até 19:30. */
export function shiftEnd(start: string, end: string, nextStart: string): string {
  const duration = toMinutes(end) - toMinutes(start);
  return fromMinutes(Math.min(toMinutes(nextStart) + (duration > 0 ? duration : 30), LAST_END));
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMinutes = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

/** Faixa visível em minutos, alinhada à hora cheia: começa às 08:00 e cobre no mínimo 4 horas. */
export function dayRange(spans: Span[], defaultFrom = 8 * 60, minLength = 4 * 60) {
  const first = spans.length ? Math.min(...spans.map((s) => s.start)) : defaultFrom;
  const last = spans.length ? Math.max(...spans.map((s) => s.end)) : defaultFrom;
  const from = Math.min(defaultFrom, Math.floor(first / 60) * 60);
  const to = Math.max(from + minLength, Math.ceil(last / 60) * 60);
  return { from, to };
}

/** Agrupa consultas que se tocam e reparte cada grupo em faixas lado a lado (menor número de faixas). */
export function placeSpans(spans: Span[]): Placed[] {
  const sorted = spans.slice().sort((a, b) => a.start - b.start || a.end - b.end);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const laneEnds: number[] = [];
  const flush = () => {
    for (const item of cluster) item.lanes = laneEnds.length;
    out.push(...cluster);
    cluster = [];
    laneEnds.length = 0;
  };
  for (const span of sorted) {
    if (cluster.length && span.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= span.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = span.end;
    clusterEnd = Math.max(clusterEnd, span.end);
    cluster.push({ ...span, lane, lanes: 1 });
  }
  flush();
  return out;
}

/** Minuto (múltiplo de SLOT_MIN) sob o ponteiro, dado o deslocamento vertical dentro da coluna. */
export const slotAt = (offsetY: number, from: number, to: number) => {
  const raw = from + Math.floor(offsetY / PX_PER_MIN / SLOT_MIN) * SLOT_MIN;
  return Math.max(from, Math.min(raw, to - SLOT_MIN));
};
