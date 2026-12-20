import { createMemo, createSignal, Show } from "solid-js";
import CalendarCheck from "lucide-solid/icons/calendar-check";
import TriangleAlert from "lucide-solid/icons/triangle-exclamation-point";
import { DayGrid, type GridColumn, type SlotClick } from "./agenda-grid";
import { fromMinutes, toMinutes } from "./agenda-layout";
import { t, type Lang } from "./i18n";
import { CountUp, reveal } from "./landing-motion";
import {
  FIT_IN_PATIENT,
  sampleAppointment,
  sampleColumns,
  sampleDay,
  sampleProfessionals,
} from "./landing-sample";
import { SectionTitle } from "./landing-parts";
import type { Appointment } from "./types";

export interface Booking {
  start: string;
  professionalId: string;
}
const SLOT = 30;

/** Prova interativa: a mesma grade do app, com conflito travado de verdade e encaixe autorizado. */
export function Proof(props: {
  lang: Lang;
  booking: Booking | null;
  setBooking: (b: Booking | null) => void;
}) {
  const [message, setMessage] = createSignal<{ conflict: boolean; text: string } | null>(null);
  const professionals = () => sampleProfessionals(props.lang);
  const columns = (): GridColumn[] => sampleColumns(props.lang);
  const appointments = createMemo<Appointment[]>(() => {
    const day = sampleDay(props.lang);
    const b = props.booking;
    if (!b) return day;
    return [
      ...day,
      sampleAppointment(props.lang, {
        id: "fit",
        professional: b.professionalId,
        patient: FIT_IN_PATIENT,
        start: b.start,
        end: fromMinutes(toMinutes(b.start) + SLOT),
        status: "agendado",
        fitIn: true,
      }),
    ];
  });
  const conflictWith = (professionalId: string, start: string) => {
    const from = toMinutes(start);
    const to = from + SLOT;
    return appointments().find(
      (a) =>
        a.professionalId === professionalId &&
        toMinutes(a.startsAt.slice(11)) < to &&
        toMinutes(a.endsAt.slice(11)) > from,
    );
  };
  const showConflict = (apt: Appointment) =>
    setMessage({
      conflict: true,
      text: t(props.lang, "proofConflict")
        .replace("{name}", apt.professionalName)
        .replace("{from}", apt.startsAt.slice(11))
        .replace("{to}", apt.endsAt.slice(11)),
    });
  const book = (professionalId: string, start: string) => {
    if (props.booking) {
      setMessage({ conflict: false, text: t(props.lang, "proofAlready") });
      return;
    }
    const clash = conflictWith(professionalId, start);
    if (clash) {
      showConflict(clash);
      return;
    }
    const prof = professionals().find((p) => p.id === professionalId)!;
    props.setBooking({ start, professionalId });
    setMessage({
      conflict: false,
      text: `${t(props.lang, "proofBooked")} ${start} · ${prof.name} · ${prof.room}`,
    });
  };
  const onSlot = (slot: SlotClick) => book(slot.column.id, slot.start);
  const undo = () => {
    props.setBooking(null);
    setMessage(null);
  };
  return (
    <section class="proof" aria-labelledby="proof-title">
      <div class="proof-copy">
        <p class="kicker" ref={reveal}>
          <span class="node" aria-hidden="true" />
          <span class="num">09:20</span>
          <span>{t(props.lang, "proofKicker")}</span>
        </p>
        <SectionTitle
          id="proof-title"
          before={t(props.lang, "proofBefore")}
          em={t(props.lang, "proofEm")}
          after={t(props.lang, "proofAfter")}
        />
        <p class="section-sub reveal" ref={reveal}>
          {t(props.lang, "proofHint")}
        </p>
        <div class="proof-actions reveal" ref={reveal}>
          <Show
            when={props.booking}
            fallback={
              <button type="button" class="btn outline" onClick={() => book("marina", "09:20")}>
                <CalendarCheck size={16} aria-hidden="true" />
                {t(props.lang, "proofAction")}
              </button>
            }
          >
            <button type="button" class="btn outline" onClick={undo}>
              {t(props.lang, "proofUndo")}
            </button>
          </Show>
        </div>
        <p
          class={`proof-message${message()?.conflict ? " is-conflict" : ""}${message() ? " has-text" : ""}`}
          role="status"
        >
          <Show when={message()?.conflict}>
            <TriangleAlert size={15} aria-hidden="true" />
          </Show>
          {message()?.text}
        </p>
        <dl class="counts reveal" ref={reveal}>
          <div>
            <dt>{t(props.lang, "countProfessionals")}</dt>
            <dd>
              <CountUp to={professionals().length} />
            </dd>
          </div>
          <div>
            <dt>{t(props.lang, "countRooms")}</dt>
            <dd>
              <CountUp to={professionals().length} />
            </dd>
          </div>
          <div>
            <dt>{t(props.lang, "countVisits")}</dt>
            <dd>
              <CountUp to={appointments().length} />
            </dd>
          </div>
        </dl>
      </div>
      <div class="proof-grid reveal" ref={reveal}>
        <span class="sample-tag">{t(props.lang, "sampleTag")}</span>
        <DayGrid
          columns={columns()}
          appointments={appointments()}
          from={480}
          to={720}
          isToday={false}
          onOpen={showConflict}
          onSlot={onSlot}
        />
      </div>
    </section>
  );
}
