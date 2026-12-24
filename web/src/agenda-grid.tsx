import { createMemo, For, Show } from "solid-js";
import { Avatar } from "./ui";
import type { Appointment } from "./types";
import { PX_PER_MIN, fromMinutes, placeSpans, slotAt, toMinutes } from "./agenda-layout";
import { StatusIcon, statusLabel } from "./status";
import { tr } from "./lang";

export interface GridColumn {
  id: string;
  title: string;
  subtitle: string;
  photo?: string;
  match: (apt: Appointment) => boolean;
}
export interface SlotClick {
  column: GridColumn;
  start: string;
}

function Block(props: {
  apt: Appointment;
  top: number;
  height: number;
  lane: number;
  lanes: number;
  index: number;
  onOpen: (apt: Appointment) => void;
}) {
  const a = () => props.apt;
  const roomy = () => props.height >= 60;
  return (
    <button
      type="button"
      class={`visit state-${a().status}${a().fitIn ? " is-fitin" : ""}`}
      data-tip={roomy() ? "" : statusLabel[a().status]}
      style={{
        top: `${props.top}px`,
        height: `${props.height}px`,
        left: `calc(${(props.lane / props.lanes) * 100}% + 4px)`,
        width: `calc(${100 / props.lanes}% - 8px)`,
        "--i": props.index,
      }}
      aria-label={`${a().patientName}, ${a().startsAt.slice(11)} ${tr("às", "to", "a las")} ${a().endsAt.slice(11)}, ${statusLabel[a().status]}`}
      onClick={(e) => {
        e.stopPropagation();
        props.onOpen(a());
      }}
    >
      <span class="visit-line">
        <strong class="num">
          {a().startsAt.slice(11)}–{a().endsAt.slice(11)}
        </strong>
        <span class="visit-room">{a().roomName}</span>
      </span>
      <span class="visit-name">
        <Avatar photo={a().patientPhoto} name={a().patientName} />
        <span class="visit-who">{a().patientName}</span>
        <Show when={!roomy()}>
          <span class="visit-state">
            <StatusIcon status={a().status} />
          </span>
        </Show>
      </span>
      <Show when={roomy()}>
        <span class="visit-state">
          <StatusIcon status={a().status} />
          <span>
            {a().fitIn
              ? `${statusLabel[a().status]} · ${tr("encaixe", "fit-in", "encaje")}`
              : statusLabel[a().status]}
          </span>
        </span>
      </Show>
    </button>
  );
}

/** Grade do dia: uma coluna por profissional (ou sala), blocos posicionados pelo horário. */
export function DayGrid(props: {
  columns: GridColumn[];
  appointments: Appointment[];
  from: number;
  to: number;
  isToday: boolean;
  onOpen: (apt: Appointment) => void;
  onSlot: (slot: SlotClick) => void;
}) {
  const height = () => (props.to - props.from) * PX_PER_MIN;
  const hours = () => Array.from({ length: (props.to - props.from) / 60 }, (_, i) => props.from + i * 60);
  const placed = createMemo(() => {
    let index = 0;
    return props.columns.map((column) => {
      const own = props.appointments.filter(column.match);
      const lanes = new Map(
        placeSpans(
          own.map((a) => ({
            id: a.id,
            start: toMinutes(a.startsAt.slice(11)),
            end: toMinutes(a.endsAt.slice(11)),
          })),
        ).map((p) => [p.id, p]),
      );
      return { column, items: own.map((apt) => ({ apt, place: lanes.get(apt.id)!, index: index++ })) };
    });
  });
  const nowMin = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const showNow = () => props.isToday && nowMin() >= props.from && nowMin() <= props.to;
  return (
    <div class="day-scroll">
      <div class="day-grid" style={{ "--cols": props.columns.length }}>
        <div class="day-corner" aria-hidden="true" />
        <For each={props.columns}>
          {(column) => (
            <div class="day-head">
              <Avatar photo={column.photo ?? ""} name={column.title} />
              <span>
                <strong>{column.title}</strong>
                <small>{column.subtitle}</small>
              </span>
            </div>
          )}
        </For>
        <div class="day-axis" style={{ height: `${height()}px` }} aria-hidden="true">
          <For each={hours()}>
            {(minute) => (
              <span class="num" style={{ top: `${(minute - props.from) * PX_PER_MIN}px` }}>
                {fromMinutes(minute)}
              </span>
            )}
          </For>
        </div>
        <For each={placed()}>
          {(col, column) => (
            <div
              class="day-col"
              style={{ height: `${height()}px`, "grid-column": column() + 2 }}
              data-tip-pointer
              data-tip={tr(
                "Clique em um horário livre para agendar",
                "Click a free slot to book",
                "Haga clic en un horario libre para agendar",
              )}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                props.onSlot({
                  column: col.column,
                  start: fromMinutes(slotAt(e.clientY - rect.top, props.from, props.to)),
                });
              }}
            >
              <For each={col.items}>
                {(item) => (
                  <Block
                    apt={item.apt}
                    top={(item.place.start - props.from) * PX_PER_MIN}
                    height={(item.place.end - item.place.start) * PX_PER_MIN}
                    lane={item.place.lane}
                    lanes={item.place.lanes}
                    index={item.index}
                    onOpen={props.onOpen}
                  />
                )}
              </For>
            </div>
          )}
        </For>
        <Show when={showNow()}>
          <div
            class="now-line"
            style={{ top: `${(nowMin() - props.from) * PX_PER_MIN}px` }}
            aria-hidden="true"
          >
            <span class="num">{fromMinutes(nowMin())}</span>
          </div>
        </Show>
      </div>
    </div>
  );
}

/** Lista do dia para telas estreitas: mesma informação da grade, em ordem de horário. */
export function DayList(props: { appointments: Appointment[]; onOpen: (apt: Appointment) => void }) {
  return (
    <ol class="day-list" aria-label={tr("Consultas do dia", "Visits of the day", "Consultas del día")}>
      <For each={props.appointments}>
        {(apt, i) => (
          <li style={{ "--i": i() }}>
            <button type="button" class={`visit-row state-${apt.status}`} onClick={() => props.onOpen(apt)}>
              <span class="visit-row-time num">
                {apt.startsAt.slice(11)}
                <small>{apt.endsAt.slice(11)}</small>
              </span>
              <span class="visit-row-body">
                <span class="visit-name">
                  <Avatar photo={apt.patientPhoto} name={apt.patientName} />
                  <strong>{apt.patientName}</strong>
                </span>
                <small>
                  {apt.professionalName} · {apt.roomName}
                </small>
              </span>
              <span class="visit-state">
                <StatusIcon status={apt.status} />
                <span>
                  {apt.fitIn
                    ? `${statusLabel[apt.status]} · ${tr("encaixe", "fit-in", "encaje")}`
                    : statusLabel[apt.status]}
                </span>
              </span>
            </button>
          </li>
        )}
      </For>
    </ol>
  );
}
