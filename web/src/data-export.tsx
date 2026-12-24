import { For } from "solid-js";
import { tr } from "./lang";
import type { Notify } from "./types";

/** Exportação dos dados da clínica: links diretos para a API, que já responde com download. */
export function DataExport(props: { notify: Notify }) {
  /** Baixa pelo script para que sessão vencida ou falha apareçam, em vez de virar um arquivo de erro. */
  const download = async (href: string, name: string) => {
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      props.notify(
        tr(
          "Não foi possível exportar. Confira a conexão ou entre de novo.",
          "Export failed. Check the connection or log in again.",
          "No se pudo exportar. Revise la conexión o ingrese de nuevo.",
        ),
        true,
      );
    }
  };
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
            <a
              class="btn ghost"
              href={file.href}
              download={file.name}
              onClick={(e) => {
                e.preventDefault();
                void download(file.href, file.name);
              }}
            >
              {file.label}
            </a>
          )}
        </For>
      </div>
    </section>
  );
}
