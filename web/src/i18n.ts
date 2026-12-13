export type Lang = "pt" | "en" | "es";
const dict = {
  agenda: { pt: "Minha agenda", en: "My schedule", es: "Mi agenda" },
  patients: { pt: "Meus pacientes", en: "My patients", es: "Mis pacientes" },
  team: { pt: "Minha equipe e salas", en: "My team and rooms", es: "Mi equipo y salas" },
  records: { pt: "Meus prontuários", en: "My records", es: "Mis historias clínicas" },
  insurances: { pt: "Meus convênios", en: "My insurers", es: "Mis convenios" },
  billing: { pt: "Meu faturamento", en: "My billing", es: "Mi facturación" },
  report: { pt: "Meu relatório", en: "My report", es: "Mi informe" },
  plan: { pt: "Meu plano", en: "My plan", es: "Mi plan" },
  logout: { pt: "Eu saio", en: "Log out", es: "Salir" },
  enter: { pt: "Eu entro", en: "Log in", es: "Entrar" },
  create: { pt: "Eu crio minha conta", en: "Create my account", es: "Crear mi cuenta" },
  save: { pt: "Eu salvo", en: "Save", es: "Guardar" },
  cancel: { pt: "Cancelar", en: "Cancel", es: "Cancelar" },
  search: { pt: "Buscar", en: "Search", es: "Buscar" },
  more: { pt: "Mais", en: "More", es: "Más" },
  language: { pt: "Meu idioma", en: "My language", es: "Mi idioma" },
} as const;
export type Key = keyof typeof dict;
export const t = (lang: Lang, key: Key) => dict[key][lang];
