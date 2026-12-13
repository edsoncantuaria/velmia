export type Lang = "pt" | "en" | "es";
const dict = {
  agenda: { pt: "Agenda", en: "Schedule", es: "Agenda" },
  patients: { pt: "Pacientes", en: "Patients", es: "Pacientes" },
  team: { pt: "Equipe e salas", en: "Team and rooms", es: "Equipo y salas" },
  records: { pt: "Prontuários", en: "Records", es: "Historias clínicas" },
  insurances: { pt: "Convênios", en: "Insurers", es: "Convenios" },
  billing: { pt: "Faturamento", en: "Billing", es: "Facturación" },
  report: { pt: "Relatório", en: "Report", es: "Informe" },
  plan: { pt: "Plano", en: "Plan", es: "Plan" },
  logout: { pt: "Sair", en: "Log out", es: "Salir" },
  enter: { pt: "Entrar", en: "Log in", es: "Entrar" },
  create: { pt: "Criar conta", en: "Create account", es: "Crear cuenta" },
  save: { pt: "Salvar", en: "Save", es: "Guardar" },
  cancel: { pt: "Cancelar", en: "Cancel", es: "Cancelar" },
  search: { pt: "Buscar", en: "Search", es: "Buscar" },
  more: { pt: "Mais", en: "More", es: "Más" },
  language: { pt: "Idioma", en: "Language", es: "Idioma" },
} as const;
export type Key = keyof typeof dict;
export const t = (lang: Lang, key: Key) => dict[key][lang];
