import { createSignal, For, onMount } from "solid-js";
import ArrowRight from "lucide-solid/icons/arrow-right";
import { StatusIcon } from "./status";
import { t, type Lang } from "./i18n";
import { LanguagePicker } from "./language-picker";
import { AuthSheet } from "./landing-auth";
import { Billing } from "./landing-billing";
import { BlurTitle, reveal, spineProgress } from "./landing-motion";
import { SectionTitle } from "./landing-parts";
import { Proof, type Booking } from "./landing-proof";
import { sampleDay, sampleProfessionals } from "./landing-sample";
import { Logo } from "./ui";

/** Landing editorial: manchete serifada, fio do dia que se desenha na rolagem e prova interativa da agenda. */
export function Landing(props: {
  lang: Lang;
  changeLang: (v: string) => void;
  notify: (m: string, e?: boolean) => void;
  onAuth: () => Promise<void>;
}) {
  const [booking, setBooking] = createSignal<Booking | null>(null);
  const day = () => sampleDay(props.lang);
  onMount(() => {
    if (new URLSearchParams(location.search).has("reset"))
      document.getElementById("acesso")?.scrollIntoView();
  });
  return (
    <div class="landing">
      <header class="landing-head">
        <span class="brand">
          <Logo />
          <strong>Velmia</strong>
        </span>
        <nav class="landing-nav" aria-label={t(props.lang, "sectionsNav")}>
          <a href="#prova">{t(props.lang, "proofKicker")}</a>
          <a href="#faturamento">{t(props.lang, "billingKicker")}</a>
          <a href="#acesso">{t(props.lang, "accessKicker")}</a>
        </nav>
        <span class="landing-head-actions">
          <LanguagePicker label={t(props.lang, "language")} value={props.lang} onChange={props.changeLang} />
          <a class="btn primary" href="#acesso">
            {t(props.lang, "skipToAccess")}
          </a>
        </span>
      </header>

      <main class="landing-main" ref={spineProgress}>
        <div class="spine" aria-hidden="true">
          <span class="spine-fill" />
        </div>

        <section class="hero" aria-labelledby="hero-title">
          <div class="hero-copy">
            <p class="kicker">
              <span class="node" aria-hidden="true" />
              <span class="num">08:00</span>
              <span>{t(props.lang, "heroEyebrow")}</span>
            </p>
            <BlurTitle
              id="hero-title"
              before={t(props.lang, "heroBefore")}
              em={t(props.lang, "heroEm")}
              after={t(props.lang, "heroAfter")}
            />
            <p class="hero-sub">{t(props.lang, "heroSub")}</p>
            <div class="hero-actions">
              <a class="btn primary hero-cta" href="#acesso">
                {t(props.lang, "heroCta")}
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a class="text-link" href="#prova">
                {t(props.lang, "heroLink")}
              </a>
            </div>
          </div>
          <div class="day-panel">
            <p class="day-panel-head">
              <span>{t(props.lang, "dayShift")}</span>
              <span class="num">08:00–12:00</span>
            </p>
            <ol class="day-feed" aria-label={t(props.lang, "heroListLabel")}>
              <For each={day()}>
                {(apt, i) => (
                  <li class={`feed-item state-${apt.status}`} style={{ "--i": i() }}>
                    <span class="feed-time num">{apt.startsAt.slice(11)}</span>
                    <span class="feed-body">
                      <strong>{apt.patientName}</strong>
                      <small>
                        {apt.professionalName} · {apt.roomName}
                      </small>
                    </span>
                    <span class="feed-state">
                      <StatusIcon status={apt.status} />
                      {apt.status === "atendido"
                        ? t(props.lang, "statusDone")
                        : t(props.lang, "statusConfirmed")}
                    </span>
                  </li>
                )}
              </For>
            </ol>
            <p class="day-panel-foot">
              <span>
                <span class="num">{sampleProfessionals(props.lang).length}</span>{" "}
                {t(props.lang, "activeRooms")} · <span class="num">0</span> {t(props.lang, "conflicts")}
              </span>
              <span class="sample-tag">{t(props.lang, "sampleTag")}</span>
            </p>
          </div>
        </section>

        <div id="prova">
          <Proof lang={props.lang} booking={booking()} setBooking={setBooking} />
        </div>
        <Billing lang={props.lang} booking={booking()} />
      </main>

      <section id="acesso" class="access" aria-labelledby="access-title">
        <div class="access-copy">
          <p class="kicker on-field" ref={reveal}>
            <span class="node" aria-hidden="true" />
            <span class="num">12:00</span>
            <span>{t(props.lang, "accessKicker")}</span>
          </p>
          <SectionTitle
            id="access-title"
            before={t(props.lang, "accessBefore")}
            em={t(props.lang, "accessEm")}
            after={t(props.lang, "accessAfter")}
          />
        </div>
        <AuthSheet lang={props.lang} notify={props.notify} onAuth={props.onAuth} />
      </section>

      <footer class="landing-foot">{t(props.lang, "landingFoot")}</footer>
    </div>
  );
}
