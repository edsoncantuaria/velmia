import { For } from "solid-js";
import { tr } from "./lang";

/** Exportação dos dados da clínica: links diretos para a API, que já responde com download. */
export function DataExport() {
  const files = () => [
    {
      href: "/api/export",
      name: "velmia-dados.json",
      label: tr("Tudo (JSON)", "Everything (JSON)", "Todo (JSON)"),
    },
    {
      href: "/api/export/patients.csv",
      name: "velmia-patients.csv",
      label: tr("Pacientes (CSV)", "Patients (CSV)", "Pacientes (CSV)"),
    },
    {
      href: "/api/export/appointments.csv",
      name: "velmia-appointments.csv",
      label: tr("Consultas (CSV)", "Visits (CSV)", "Consultas (CSV)"),
    },
    {
      href: "/api/export/bills.csv",
      name: "velmia-bills.csv",
      label: tr("Guias (CSV)", "Claims (CSV)", "Guías (CSV)"),
    },
  ];
  return (
    <section class="data-export" aria-labelledby="export-title">
      <h2 id="export-title" class="section-title">
        {tr("Exportar dados da clínica", "Export clinic data", "Exportar datos de la clínica")}
      </h2>
      <p class="muted">
        {tr(
          "Cópia dos cadastros, consultas, prontuários e guias. Senhas e sessões nunca entram.",
          "A copy of records, visits, clinical notes and claims. Passwords and sessions are never included.",
          "Copia de cadastros, consultas, historias clínicas y guías. Contraseñas y sesiones nunca se incluyen.",
        )}
      </p>
      <div class="toolbar">
        <For each={files()}>
          {(file) => (
            <a class="btn ghost" href={file.href} download={file.name}>
              {file.label}
            </a>
          )}
        </For>
      </div>
    </section>
  );
}
