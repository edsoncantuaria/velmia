import { For, Show, type Component } from "solid-js";
import CalendarCheck from "lucide-solid/icons/calendar-check";
import Check from "lucide-solid/icons/check";
import FileText from "lucide-solid/icons/file-text";
import TriangleAlert from "lucide-solid/icons/triangle-exclamation-point";
import { t, type Lang } from "./i18n";
import { reveal } from "./landing-motion";
import { SectionTitle } from "./landing-parts";
import { sampleProfessionals } from "./landing-sample";
import type { Booking } from "./landing-proof";
import { Info } from "./ui";

interface Line {
  code: string;
  detail: string;
  badge: string;
  tone: "claim" | "denial" | "appeal" | "fitin";
}

const toneIcon: Record<Line["tone"], Component<{ size?: number; "aria-hidden"?: "true" }>> = {
  claim: FileText,
  denial: TriangleAlert,
  appeal: Check,
  fitin: CalendarCheck,
};

/** Faturamento ligado à consulta: cada linha entra em sequência; o encaixe da prova gera uma guia nova. */
export function Billing(props: { lang: Lang; booking: Booking | null }) {
  const lines = (): Line[] => {
    const l = props.lang;
    const base: Line[] = [
      {
        code: "GUIA-00001",
        detail: `08:00 · Dra. Marina · ${t(l, "sampleInsurer")} · ${t(l, "sampleProcedure")}`,
        badge: t(l, "stepClaim"),
        tone: "claim",
      },
      {
        code: "GLOSA-01",
        detail: `GUIA-00001 · ${t(l, "sampleDenialReason")}`,
        badge: t(l, "stepDenial"),
        tone: "denial",
      },
      {
        code: "RECURSO-01",
        detail: `GLOSA-01 · ${t(l, "sampleAppealDetail")}`,
        badge: t(l, "stepAppeal"),
        tone: "appeal",
      },
    ];
    const b = props.booking;
    if (!b) return base;
    const prof = sampleProfessionals(l).find((p) => p.id === b.professionalId)!;
    return [
      ...base,
      {
        code: "GUIA-00002",
        detail: `${b.start} · ${prof.name} · ${t(l, "samplePrivate")} · ${t(l, "sampleProcedure")}`,
        badge: t(l, "stepFitIn"),
        tone: "fitin",
      },
    ];
  };
  return (
    <section id="faturamento" class="billing" aria-labelledby="billing-title">
      <p class="kicker" ref={reveal}>
        <span class="node" aria-hidden="true" />
        <span class="num">10:45</span>
        <span>{t(props.lang, "billingKicker")}</span>
      </p>
      <SectionTitle
        id="billing-title"
        before={t(props.lang, "billingBefore")}
        em={t(props.lang, "billingEm")}
        after={t(props.lang, "billingAfter")}
      />
      <div class="ledger reveal" ref={reveal} aria-label={t(props.lang, "billingFlowTitle")}>
        <div class="ledger-head">
          <h3>{t(props.lang, "billingFlowTitle")}</h3>
          <Info text={t(props.lang, "billingFlowInfo")} />
          <span class="sample-tag">{t(props.lang, "sampleTag")}</span>
        </div>
        <ol class="ledger-lines">
          <For each={lines()}>
            {(line, i) => (
              <li class={`ledger-line tone-${line.tone}`} style={{ "--i": i() }}>
                <span class="ledger-step num">{String(i() + 1).padStart(2, "0")}</span>
                <strong class="ledger-code num">{line.code}</strong>
                <span class="ledger-detail">{line.detail}</span>
                <span class="ledger-badge">
                  {(() => {
                    const Icon = toneIcon[line.tone];
                    return <Icon size={13} aria-hidden="true" />;
                  })()}
                  {line.badge}
                </span>
              </li>
            )}
          </For>
        </ol>
        <Show when={props.booking}>
          <p class="ledger-note">{t(props.lang, "proofBooked")}</p>
        </Show>
      </div>
    </section>
  );
}
