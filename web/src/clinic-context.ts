import { createContext, useContext } from "solid-js";
import type { Data, Notify } from "./types";

export interface Clinic {
  data: () => Data;
  reload: () => Promise<void>;
  notify: Notify;
}

export const ClinicContext = createContext<Clinic>();

/** Dados da clínica para os cadastros que abrem de qualquer tela. */
export function useClinic() {
  const clinic = useContext(ClinicContext);
  if (!clinic) throw new Error("ClinicContext ausente");
  return clinic;
}
