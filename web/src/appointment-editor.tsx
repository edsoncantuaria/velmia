import { createSignal } from "solid-js";
import { post, put } from "./api";
import { AppointmentForm, defaultEnd } from "./agenda-form";
import { shiftEnd } from "./agenda-layout";
import { useClinic } from "./clinic-context";
import { tr } from "./lang";
import { available, insuranceOfPatient } from "./options";
import type { Appointment, Data } from "./types";
import { useBusy } from "./ui";

/** Valores iniciais: a consulta aberta, o que veio do atalho ou o primeiro cadastro disponível. */
function initialForm(data: Data, day: string, apt?: Appointment, prefill: Record<string, string> = {}) {
  const start = prefill.start ?? (apt ? apt.startsAt.slice(11) : "08:00");
  const patientId = apt?.patientId ?? prefill.patientId ?? available(data.patients)[0]?.id ?? "";
  return {
    patientId,
    professionalId:
      prefill.professionalId || apt?.professionalId || data.professionals.find((p) => p.active)?.id || "",
    roomId: prefill.roomId ?? apt?.roomId ?? available(data.rooms)[0]?.id ?? "",
    procedureId: apt?.procedureId ?? available(data.procedures)[0]?.id ?? "",
    insuranceId: apt ? apt.insuranceId : insuranceOfPatient(data, patientId),
    day: apt ? apt.startsAt.slice(0, 10) : day,
    start,
    end: apt ? apt.endsAt.slice(11) : defaultEnd(start),
    status: apt?.status ?? "agendado",
    fitIn: apt?.fitIn ? "sim" : "nao",
    notes: apt?.notes ?? "",
  };
}

/** Consulta nova ou existente, aberta da agenda ou de qualquer tela que precise marcar uma. */
export function AppointmentEditor(props: {
  appointment?: Appointment;
  prefill?: Record<string, string>;
  day: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
  /** Atalho "agendar outra" no aviso de sucesso. */
  onAgain?: () => void;
  onAddNote?: (patientId: string, appointmentId: string) => void;
  onPatientFile?: (patientId: string) => void;
}) {
  const clinic = useClinic();
  const apt = props.appointment;
  const [form, setForm] = createSignal<Record<string, string>>(
    initialForm(clinic.data(), props.day, apt, props.prefill),
  );
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [tried, setTried] = createSignal(false);
  const [saving, guard] = useBusy();
  const save = guard(async () => {
    const f = form();
    const payload = {
      patientId: f.patientId,
      professionalId: f.professionalId,
      roomId: f.roomId,
      procedureId: f.procedureId,
      insuranceId: f.insuranceId,
      startsAt: `${f.day}T${f.start}`,
      endsAt: `${f.day}T${f.end}`,
      status: f.status,
      fitIn: f.fitIn === "sim",
      notes: f.notes,
    };
    try {
      const result = apt
        ? await put<{ id?: string }>(`/api/appointments/${apt.id}`, payload)
        : await post<{ id?: string }>("/api/appointments", payload);
      const again = props.onAgain;
      clinic.notify(
        tr("Consulta salva na agenda.", "Visit saved to the schedule.", "Consulta guardada en la agenda."),
        false,
        again && {
          label: tr("Agendar outra consulta", "Book another visit", "Agendar otra consulta"),
          run: again,
        },
      );
      await clinic.reload();
      props.onSaved?.(result.id ?? apt?.id ?? "");
      props.onClose();
    } catch (e) {
      setTried(true);
      clinic.notify((e as Error).message, true);
    }
  });
  const [, guardRemind] = useBusy();
  const remind = guardRemind(async () => {
    try {
      await post(`/api/appointments/${apt!.id}/remind`, {});
      clinic.notify(
        tr(
          "Lembrete enviado ao paciente.",
          "Reminder sent to the patient.",
          "Recordatorio enviado al paciente.",
        ),
      );
      await clinic.reload();
    } catch (e) {
      clinic.notify((e as Error).message, true);
    }
  });
  const set = (key: string) => (value: string) => {
    const current = form();
    // Mudar o início leva o fim junto, mantendo a duração; mudar o fim não mexe no início.
    const next = { ...current, [key]: value };
    if (key === "start") next.end = shiftEnd(current.start, current.end, value);
    // Trocar o paciente traz o convênio do cadastro dele; a escolha continua editável.
    if (key === "patientId") next.insuranceId = insuranceOfPatient(clinic.data(), value);
    setForm(next);
  };
  return (
    <AppointmentForm
      data={clinic.data()}
      form={form()}
      set={set}
      appointmentId={apt?.id}
      menuOpen={menuOpen()}
      setMenuOpen={setMenuOpen}
      notify={clinic.notify}
      reload={clinic.reload}
      onRemind={remind}
      onClose={props.onClose}
      onSave={save}
      saving={saving()}
      showErrors={tried()}
      reminderSentAt={clinic.data().appointments.find((a) => a.id === apt?.id)?.reminderSentAt}
      onAddNote={apt && props.onAddNote ? () => props.onAddNote!(apt.patientId, apt.id) : undefined}
      onPatientFile={apt && props.onPatientFile ? () => props.onPatientFile!(apt.patientId) : undefined}
    />
  );
}
