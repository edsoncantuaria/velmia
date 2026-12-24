import { createSignal } from "solid-js";
import { api, ApiError, todayLocal } from "./api";
import type { Data } from "./types";

const emptyData: Data = {
  patients: [],
  professionals: [],
  rooms: [],
  insurances: [],
  procedures: [],
  prices: [],
  appointments: [],
  records: [],
  bills: [],
  glosas: [],
};
const appointmentsOf = (day: string) =>
  api<{ appointments: Data["appointments"] }>(`/api/appointments?day=${day}`);

async function fetchClinic(day: string): Promise<Data> {
  const [patients, professionals, rooms, insurances, appointments, records, bills] = await Promise.all([
    api<{ patients: Data["patients"] }>("/api/patients"),
    api<{ professionals: Data["professionals"] }>("/api/professionals"),
    api<{ rooms: Data["rooms"] }>("/api/rooms"),
    api<{ insurances: Data["insurances"]; procedures: Data["procedures"]; prices: Data["prices"] }>(
      "/api/insurances",
    ),
    appointmentsOf(day),
    api<{ records: Data["records"] }>("/api/records"),
    api<{ bills: Data["bills"]; glosas: Data["glosas"] }>("/api/bills"),
  ]);
  return { ...patients, ...professionals, ...rooms, ...insurances, ...appointments, ...records, ...bills };
}

/**
 * Dados da clínica. `error` sem `ready` é falha na primeira carga; com `ready`, a tela segue com o que
 * já tinha e avisa que está desatualizada. Respostas antigas nunca sobrescrevem as novas.
 */
export function createClinicData(onExpired: (message: string) => void) {
  const [data, setData] = createSignal<Data>(emptyData);
  const [day, setDay] = createSignal(todayLocal());
  const [ready, setReady] = createSignal(false);
  const [error, setError] = createSignal("");
  const [dayLoading, setDayLoading] = createSignal(false);
  const [dayError, setDayError] = createSignal("");
  let latest = 0;
  let latestDay = 0;
  const expired = (e: unknown) => {
    const is = e instanceof ApiError && e.status === 401;
    if (is) onExpired(e.message);
    return is;
  };
  const reload = async () => {
    const ticket = ++latest;
    const forDay = day();
    try {
      const next = await fetchClinic(forDay);
      if (ticket !== latest) return;
      const sameDay = forDay === day();
      setData(sameDay ? next : { ...next, appointments: data().appointments });
      if (sameDay) {
        setDayLoading(false);
        setDayError("");
      }
      setReady(true);
      setError("");
    } catch (e) {
      if (ticket === latest && !expired(e)) setError((e as Error).message);
    }
  };
  const changeDay = async (next: string) => {
    const ticket = ++latestDay;
    setDay(next);
    setData({ ...data(), appointments: [] });
    setDayLoading(true);
    setDayError("");
    try {
      const result = await appointmentsOf(next);
      if (ticket !== latestDay) return;
      setData({ ...data(), appointments: result.appointments });
      setDayLoading(false);
    } catch (e) {
      if (ticket !== latestDay || expired(e)) return;
      setDayError((e as Error).message);
      setDayLoading(false);
    }
  };
  const reset = () => {
    latest++;
    latestDay++;
    setData(emptyData);
    setReady(false);
    setError("");
    setDayLoading(false);
    setDayError("");
  };
  return { data, day, ready, error, dayLoading, dayError, reload, changeDay, reset };
}
