import type { GridColumn } from "./agenda-grid";
import { t, type Lang } from "./i18n";
import type { Appointment } from "./types";

/** Dia de exemplo da landing: mesma forma de dado do app, identificado como exemplo na página. */
export interface SampleProfessional {
  id: string;
  name: string;
  room: string;
  specialty: string;
}

export const sampleProfessionals = (lang: Lang): SampleProfessional[] => [
  { id: "marina", name: "Dra. Marina", room: t(lang, "room1"), specialty: t(lang, "specCardio") },
  { id: "rafael", name: "Dr. Rafael", room: t(lang, "room2"), specialty: t(lang, "specOdonto") },
  { id: "beatriz", name: "Dra. Beatriz", room: t(lang, "room3"), specialty: t(lang, "specGeneral") },
];

export const sampleColumns = (lang: Lang): GridColumn[] =>
  sampleProfessionals(lang).map((p) => ({
    id: p.id,
    title: p.name,
    subtitle: `${p.specialty} · ${p.room}`,
    match: (a) => a.professionalId === p.id,
  }));

export function sampleAppointment(
  lang: Lang,
  base: {
    id: string;
    professional: string;
    patient: string;
    start: string;
    end: string;
    status: string;
    fitIn?: boolean;
  },
): Appointment {
  const prof = sampleProfessionals(lang).find((p) => p.id === base.professional)!;
  return {
    id: base.id,
    patientId: base.id,
    professionalId: prof.id,
    roomId: prof.id,
    procedureId: "",
    insuranceId: "",
    startsAt: `2026-01-05T${base.start}`,
    endsAt: `2026-01-05T${base.end}`,
    status: base.status,
    fitIn: base.fitIn ? 1 : 0,
    notes: "",
    reminderSentAt: "",
    patientName: base.patient,
    patientPhoto: "",
    patientEmail: "",
    professionalName: prof.name,
    professionalPhoto: "",
    specialty: prof.specialty,
    roomName: prof.room,
    procedureName: "",
    insuranceName: "",
  };
}

export const sampleDay = (lang: Lang): Appointment[] => [
  sampleAppointment(lang, {
    id: "s1",
    professional: "marina",
    patient: "Ana Beatriz Costa",
    start: "08:00",
    end: "08:40",
    status: "atendido",
  }),
  sampleAppointment(lang, {
    id: "s2",
    professional: "rafael",
    patient: "Carlos Eduardo Melo",
    start: "08:30",
    end: "09:10",
    status: "confirmado",
  }),
  sampleAppointment(lang, {
    id: "s3",
    professional: "beatriz",
    patient: "Fernanda Rocha",
    start: "09:00",
    end: "09:30",
    status: "confirmado",
  }),
];

export const FIT_IN_PATIENT = "João Pedro";
