import type { Data, Patient } from "./types";

/** Arquivados saem das escolhas novas, mas continuam aparecendo em quem já os usa. */
export const available = <T extends { id: string; archivedAt: string }>(list: T[], currentId = "") =>
  list.filter((item) => !item.archivedAt || item.id === currentId);

/** Convênio cadastrado do paciente; vazio é particular. */
export const insuranceOfPatient = (data: Data, patientId: string) => {
  const insurer = data.patients.find((p) => p.id === patientId)?.insuranceId ?? "";
  return data.insurances.some((i) => i.id === insurer && !i.archivedAt) ? insurer : "";
};

/** Mesmo critério da guia no servidor: preço do convênio e, na falta dele, o particular. */
export const expectedPrice = (data: Data, insuranceId: string, procedureId: string) => {
  const table = data.prices.find((p) => p.insuranceId === insuranceId && p.procedureId === procedureId);
  if (table) return { cents: table.priceCents, fromTable: true };
  const base = data.procedures.find((p) => p.id === procedureId)?.basePriceCents ?? 0;
  return { cents: base, fromTable: false };
};

const digits = (value: string) => value.replace(/\D/g, "");

/** Busca por nome, e-mail ou pelos dígitos de CPF, telefone e carteirinha. */
export const matchesPatient = (patient: Patient, query: string) => {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  if (`${patient.name} ${patient.email} ${patient.insuranceCard}`.toLowerCase().includes(text)) return true;
  const number = /^[\d\s().+-]+$/.test(text) ? digits(text) : "";
  return (
    number.length >= 3 &&
    [patient.document, patient.phone, patient.insuranceCard].some((value) => digits(value).includes(number))
  );
};

export const ageOf = (birthDate: string, today: string) => {
  if (!birthDate) return null;
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
};
