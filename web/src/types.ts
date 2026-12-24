export interface Patient {
  id: string;
  name: string;
  document: string;
  birthDate: string;
  phone: string;
  email: string;
  insuranceId: string;
  insuranceCard: string;
  notes: string;
  photo: string;
  insuranceName: string;
  archivedAt: string;
}
export interface Professional {
  id: string;
  name: string;
  specialty: string;
  council: string;
  email: string;
  phone: string;
  photo: string;
  active: number;
}
export interface Room {
  id: string;
  name: string;
  kind: string;
  archivedAt: string;
}
export interface Insurance {
  id: string;
  name: string;
  ansCode: string;
  paymentDays: number;
  archivedAt: string;
}
export interface Procedure {
  id: string;
  code: string;
  name: string;
  basePriceCents: number;
  archivedAt: string;
}
export interface InsurancePrice {
  id: string;
  insuranceId: string;
  procedureId: string;
  priceCents: number;
}
export interface Appointment {
  id: string;
  patientId: string;
  professionalId: string;
  roomId: string;
  procedureId: string;
  insuranceId: string;
  startsAt: string;
  endsAt: string;
  status: string;
  fitIn: number;
  notes: string;
  reminderSentAt: string;
  patientName: string;
  patientPhoto: string;
  patientEmail: string;
  professionalName: string;
  professionalPhoto: string;
  specialty: string;
  roomName: string;
  procedureName: string;
  insuranceName: string;
}
export interface ClinicalRecord {
  id: string;
  patientId: string;
  appointmentId: string;
  professionalId: string;
  evolution: string;
  proceduresDone: string;
  attachmentName: string;
  createdAt: string;
  patientName: string;
  patientPhoto: string;
  professionalName: string;
}
export interface Bill {
  id: string;
  appointmentId: string;
  patientId: string;
  insuranceId: string;
  guideNumber: string;
  amountCents: number;
  paidCents: number;
  glossedCents: number;
  balanceCents: number;
  dueDate: string;
  paidAt: string;
  status: string;
  patientName: string;
  patientPhoto: string;
  insuranceName: string;
  hasPayments: number;
}
export interface Glosa {
  id: string;
  billId: string;
  reason: string;
  amountCents: number;
  status: string;
  appeal: string;
  guideNumber: string;
  createdAt: string;
}
export interface Plan {
  key: string;
  name: string;
  priceCents: number;
  maxProfessionals: number;
  maxPatients: number;
}
export interface Charge {
  id: string;
  provider: string;
  status: string;
  amountCents: number;
  installments: number;
  checkoutUrl: string;
  pixCode: string;
  createdAt: string;
}
export interface Data {
  patients: Patient[];
  professionals: Professional[];
  rooms: Room[];
  insurances: Insurance[];
  procedures: Procedure[];
  prices: InsurancePrice[];
  appointments: Appointment[];
  records: ClinicalRecord[];
  bills: Bill[];
  glosas: Glosa[];
}
export type Notify = (
  message: string,
  level?: boolean | "warn",
  action?: { label: string; run: () => void },
) => void;
