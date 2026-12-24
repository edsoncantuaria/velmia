import { createSignal, Match, Show, Switch } from "solid-js";
import { useClinic } from "./clinic-context";
import { PriceModal } from "./form-price";
import { InsuranceModal, ProcedureModal } from "./form-catalog";
import { InsurerTable, PriceTable, ProcedureTable } from "./insurance-tables";
import { tr } from "./lang";
import { NewButton } from "./new-button";
import { Tabs } from "./tabs";
import type { Insurance, Procedure } from "./types";
import { Info } from "./ui";

type Tab = "insurers" | "procedures" | "prices";

export function Insurances() {
  const clinic = useClinic();
  const [tab, setTab] = createSignal<Tab>("insurers");
  const [insurance, setInsurance] = createSignal<{ item?: Insurance } | null>(null);
  const [procedure, setProcedure] = createSignal<{ item?: Procedure } | null>(null);
  const [price, setPrice] = createSignal<{ insuranceId?: string; procedureId?: string } | null>(null);
  const newInsurance = () => setInsurance({});
  const newProcedure = () => setProcedure({});
  return (
    <section>
      <Tabs
        label={tr("Convênios e preços", "Insurers and prices", "Convenios y precios")}
        items={[
          { key: "insurers", label: tr("Convênios", "Insurers", "Convenios") },
          { key: "procedures", label: tr("Procedimentos", "Procedures", "Procedimientos") },
          { key: "prices", label: tr("Tabela de preços", "Price list", "Tabla de precios") },
        ]}
        active={tab()}
        onChange={setTab}
      >
        <div class="toolbar section-bar">
          <Info
            text={tr(
              "O valor particular vale quando não há preço do convênio. A guia nasce com o preço da tabela do convênio do paciente.",
              "The self-pay price applies when the insurer has no price. The claim uses the price from the patient's insurer table.",
              "El valor particular rige si el convenio no tiene precio. La guía nace con el precio de la tabla del convenio del paciente.",
            )}
          />
          <span class="spacer" />
          <Switch>
            <Match when={tab() === "insurers"}>
              <NewButton
                label={tr("Novo convênio", "New insurer", "Nuevo convenio")}
                onClick={newInsurance}
              />
            </Match>
            <Match when={tab() === "procedures"}>
              <NewButton
                label={tr("Novo procedimento", "New procedure", "Nuevo procedimiento")}
                onClick={newProcedure}
              />
            </Match>
            <Match when={tab() === "prices"}>
              <NewButton label={tr("Novo preço", "New price", "Nuevo precio")} onClick={() => setPrice({})} />
            </Match>
          </Switch>
        </div>
        <Switch>
          <Match when={tab() === "insurers"}>
            <InsurerTable onNew={newInsurance} onEdit={(item) => setInsurance({ item })} />
          </Match>
          <Match when={tab() === "procedures"}>
            <ProcedureTable onNew={newProcedure} onEdit={(item) => setProcedure({ item })} />
          </Match>
          <Match when={tab() === "prices"}>
            <PriceTable
              onPrice={(insuranceId, procedureId) => setPrice({ insuranceId, procedureId })}
              onNewInsurance={newInsurance}
              onNewProcedure={newProcedure}
              onNewPrice={() => setPrice({})}
              hasPrices={clinic.data().prices.length > 0}
            />
          </Match>
        </Switch>
      </Tabs>
      <Show when={insurance()}>
        <InsuranceModal insurance={insurance()!.item} onClose={() => setInsurance(null)} />
      </Show>
      <Show when={procedure()}>
        <ProcedureModal procedure={procedure()!.item} onClose={() => setProcedure(null)} />
      </Show>
      <Show when={price()}>
        <PriceModal {...price()!} onClose={() => setPrice(null)} />
      </Show>
    </section>
  );
}
