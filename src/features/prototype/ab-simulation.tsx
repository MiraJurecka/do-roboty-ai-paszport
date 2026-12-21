import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BackLink } from "@/components/back-link";
import { MatchScore } from "./match-score";
import { Empty, NotFound, Notice, PageTitle } from "./shell";
import { Field } from "./workspace";
import { usePrototype } from "./store";
import {
  candidateStageResponseLabels,
  companyFirstPublicationAt,
  companyVariant,
  computeAbMetrics,
  currentPerson,
  isCredibleContinuation,
  reasonCategories,
  reasonCategoryLabels,
  roleShortlistSummary,
  stageLabels,
  type Application,
  type ReasonCategory,
} from "./model";
import { passportPaths, type Passport } from "./passport-data";
import {
  ImpactAxis,
  PassportFacts,
  StoryHighlights,
  StorySuggestion,
  scales,
  storyTitles,
  textFields,
} from "./passport";

const emptyPassport: Passport = {
  context: "",
  contribution: "",
  outcome: "",
  evidence: "",
  impact: [0, 0, 0, 0, 0],
  shared: false,
  storyChoices: {},
};

const samplePassportsByCandidate: Record<string, Omit<Passport, "shared">> = {
  "candidate-anna": {
    context:
      "Zespół 18 konsultantów ręcznie klasyfikował i odpowiadał na powtarzalne zgłoszenia operacyjne z arkuszy i maili.",
    contribution:
      "Przeprowadziłam 12 wywiadów, zawęziłam pilotaż do 3 kategorii spraw, ustaliłam próg pewności modelu i zasady ręcznej eskalacji. Integrację API pisał dwuosobowy zespół inżynierów.",
    outcome:
      "Średni czas obsługi zgłoszenia spadł z 14 do 9,8 minuty (-30%) w ciągu 6 tygodni pilotażu.",
    evidence:
      "Porównanie logów czasu z 4 tygodni przed i 6 tygodni po wdrożeniu na 640 zgłoszeniach; nie mierzyliśmy trwałości powyżej kwartału.",
    impact: [4, 2, 4, 3, 4],
    storyChoices: {
      contribution: {
        status: "confirmed",
        title: "Samodzielne zawężenie zakresu pilotażu i zasad eskalacji",
      },
      outcome: { status: "confirmed", title: "Skrócenie czasu obsługi o 30% na 640 zgłoszeniach" },
    },
  },
  "candidate-marek": {
    context:
      "Klienci B2B czekali ponad dobę na odpowiedź wsparcia przy wdrożeniach nowych integracji.",
    contribution:
      "Zmapowałem 80 historycznych zgłoszeń, zaprojektowałem szablon diagnozy z AI i ustaliłem z trzema klientami kryteria odbioru. Model wdrażał zespół platformowy.",
    outcome: "Mediana pierwszej merytorycznej odpowiedzi skróciła się z 26 do 19,5 godziny (-25%).",
    evidence:
      "Dane z systemu ticketowego z dwóch miesięcy po wdrożeniu; równolegle do zespołu wsparcia dołączyła jedna osoba.",
    impact: [4, 3, 3, 3, 4],
    storyChoices: {
      outcome: { status: "confirmed", title: "Mediana odpowiedzi krótsza o 25%" },
    },
  },
};

function formatPercent(numerator: number, denominator: number): string {
  if (!denominator) return "0%";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

export function VariantBadge({ variant }: { variant: "A" | "B" }) {
  return (
    <Badge
      variant="outline"
      className={
        variant === "B"
          ? "border-foreground bg-[var(--gui-color-1)] font-semibold text-foreground"
          : "border-foreground bg-card font-semibold text-foreground"
      }
    >
      {variant === "B"
        ? "Wariant B · Paszport po aplikacji"
        : "Wariant A · Obecny proces (kontrola)"}
    </Badge>
  );
}

export function PostSubmitPassportPrompt({ applicationId }: { applicationId: string }) {
  const { state } = usePrototype();
  const person = currentPerson(state);
  const [dismissed, setDismissed] = useState(false);
  const application = state.applications.find(
    (item) => item.id === applicationId && item.candidateId === person?.id,
  );
  if (!application || dismissed) return null;
  if (companyVariant(state, application.companyId) !== "B") return null;
  const passport = state.abExperiment?.applicationPassports[application.id];
  if (passport?.shared) return null;
  const company = state.companies.find((item) => item.id === application.companyId);

  return (
    <section
      aria-labelledby="post-submit-passport-heading"
      className="prototype-panel mb-6 space-y-3 border border-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <VariantBadge variant="B" />
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Krok dobrowolny po wysłaniu aplikacji
        </span>
      </div>
      <h2 id="post-submit-passport-heading" className="text-xl font-semibold">
        Dołącz Paszport doświadczenia do zgłoszenia na rolę „{application.jobTitle}”
      </h2>
      <p className="text-muted-foreground">
        Twoja zwykła aplikacja trafiła już do firmy <strong>{company?.name}</strong>. Możesz dodać
        Paszport (własne działanie, rezultat i sposób sprawdzenia) przypisany wyłącznie do tego
        zgłoszenia — nie trafi on do Twojego profilu ani do firm w grupie kontrolnej. Pominięcie nie
        obniża oceny aplikacji.
      </p>
      <div className="flex flex-wrap gap-3 pt-1">
        <Link to={`/app/aplikacje/${application.id}/paszport`} className={buttonVariants()}>
          Uzupełnij i dołącz Paszport
        </Link>
        <Button type="button" variant="outline" onClick={() => setDismissed(true)}>
          Pomiń — zostaw samą aplikację
        </Button>
      </div>
    </section>
  );
}

export function ApplicationPassportPage() {
  const { id } = useParams();
  const { state, run } = usePrototype();
  const navigate = useNavigate();
  const person = currentPerson(state)!;
  const application = state.applications.find(
    (item) => item.id === id && item.candidateId === person.id,
  );
  const job = state.jobs.find((item) => item.id === application?.jobId);
  const company = state.companies.find((item) => item.id === application?.companyId);
  const existing = id ? state.abExperiment?.applicationPassports[id] : undefined;
  const [value, setValue] = useState<Passport>(existing ?? emptyPassport);
  const [step, setStep] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [validationError, setValidationError] = useState("");

  if (!application || !job) return <NotFound />;
  if (companyVariant(state, application.companyId) !== "B") {
    return (
      <Empty>
        <p className="mb-4">
          Ta oferta należy do wariantu kontrolnego A — w tym procesie obowiązuje wyłącznie zwykła
          aplikacja bez Paszportu.
        </p>
        <Link className={buttonVariants({ variant: "outline" })} to={`/app/aplikacje/${id}`}>
          Wróć do wysłanej aplikacji
        </Link>
      </Empty>
    );
  }

  const steps = [
    "Przykład pracy",
    "Twój osobisty wkład i rezultat",
    "Sugestie AI do ogłoszenia",
    "Podgląd i udostępnienie",
  ];
  const sample =
    samplePassportsByCandidate[person.id] ?? samplePassportsByCandidate["candidate-anna"];

  const patchValue = (patch: Partial<Passport>) => {
    setValue((previous) => ({ ...previous, ...patch }));
    setStatusMessage("");
    setValidationError("");
  };

  async function savePassport(shared: boolean) {
    setValidationError("");
    if (shared && (!value.contribution.trim() || !value.outcome.trim())) {
      setValidationError("Przed udostępnieniem uzupełnij osobisty wkład oraz rezultat.");
      setStep(1);
      return;
    }
    if (
      await run({
        type: "app_passport_save",
        applicationId: application!.id,
        value: { ...value, shared },
      })
    ) {
      setStatusMessage(
        shared
          ? "Paszport został dołączony wyłącznie do tego zgłoszenia."
          : "Udostępnienie Paszportu w tym zgłoszeniu zostało cofnięte.",
      );
      setValue((previous) => ({ ...previous, shared }));
    }
  }

  return (
    <section className="prototype-section max-w-4xl space-y-5">
      <BackLink to={`/app/aplikacje/${application.id}`}>Wróć do wysłanej aplikacji</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <VariantBadge variant="B" />
          <h1 className="mt-3">Paszport doświadczenia do zgłoszenia</h1>
          <p className="mt-2 text-muted-foreground">
            Rola: <strong>{application.jobTitle}</strong> · Firma: <strong>{company?.name}</strong>{" "}
            · Ścieżka: <strong>{passportPaths[job.category].label}</strong>
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setValue({
              ...sample,
              shared: value.shared,
            })
          }
        >
          Wypełnij przykładem kandydata
        </Button>
      </div>

      <Notice>
        Twoja zwykła aplikacja została już wysłana. Paszport jest dobrowolny i przypisany wyłącznie
        do tego zgłoszenia — firmy w wariancie A go nie widzą. Sugestie AI nie są weryfikacją
        kompetencji.
      </Notice>

      <div className="prototype-panel prototype-form space-y-5">
        <div className="flex flex-wrap gap-2" aria-label="Kroki Paszportu do zgłoszenia">
          {steps.map((label, index) => (
            <Button
              key={label}
              type="button"
              size="sm"
              variant={step === index ? "default" : "outline"}
              aria-current={step === index ? "step" : undefined}
              onClick={() => setStep(index)}
            >
              {index + 1}. {label}
            </Button>
          ))}
        </div>

        <h2>{steps[step]}</h2>

        {step === 0 && (
          <Field label={textFields[0][1]}>
            <Textarea
              maxLength={2000}
              value={value.context}
              onChange={(event) => {
                const storyChoices = { ...value.storyChoices };
                delete storyChoices.context;
                patchValue({ context: event.target.value, storyChoices });
              }}
              placeholder="W jakim zespole i procesie działał opisywany projekt?"
            />
          </Field>
        )}

        {step === 1 && (
          <div className="space-y-4">
            {textFields.slice(1).map(([key, label]) => (
              <Field key={key} label={label}>
                <Textarea
                  maxLength={2000}
                  value={value[key]}
                  onChange={(event) => {
                    const storyChoices = { ...value.storyChoices };
                    delete storyChoices[key];
                    patchValue({ [key]: event.target.value, storyChoices });
                  }}
                />
              </Field>
            ))}
            <p className="text-sm text-muted-foreground">
              Skale 1–5 są opcjonalne i pokazują Twoją samoocenę, nie automatyczny ranking.
            </p>
            {scales.map(([label, ...levels], index) => (
              <Field key={label} label={label}>
                <input
                  type="range"
                  className="accent-primary"
                  min={0}
                  max={5}
                  value={value.impact[index]}
                  aria-label={label}
                  aria-valuetext={levels[value.impact[index] - 1] ?? "Nie podano"}
                  onChange={(event) =>
                    patchValue({
                      impact: value.impact.map((current, position) =>
                        position === index ? event.target.valueAsNumber : current,
                      ),
                    })
                  }
                />
                <span>{levels[value.impact[index] - 1] ?? "Nie podano"}</span>
              </Field>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <p>
              Sprawdź sugerowane wyróżnienia dla ogłoszenia <strong>{job.title}</strong>. Możesz je
              potwierdzić, zmienić tytuł albo odrzucić — rekruter zobaczy wyłącznie fragmenty
              potwierdzone przez Ciebie.
            </p>
            {textFields.map(
              ([key]) =>
                value[key].trim() && (
                  <StorySuggestion
                    key={key}
                    title={storyTitles[job.category][key]}
                    quote={value[key]}
                    choice={value.storyChoices[key]}
                    onChoice={(choice) =>
                      patchValue({ storyChoices: { ...value.storyChoices, [key]: choice } })
                    }
                  />
                ),
            )}
            {!textFields.some(([key]) => value[key].trim()) && (
              <Notice>Najpierw uzupełnij opis w krokach 1–2, aby ocenić sugestie AI.</Notice>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            {statusMessage && (
              <Notice>
                <strong>{statusMessage}</strong>
              </Notice>
            )}
            <PassportFacts value={value} />
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="font-semibold">Potwierdzone fragmenty dla rekrutera</h3>
              <StoryHighlights value={value} />
            </div>
          </div>
        )}

        {validationError && (
          <p role="alert" className="error-message">
            {validationError}
          </p>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
              Wstecz
            </Button>
          )}
          {step < 3 ? (
            <Button type="button" onClick={() => setStep(step + 1)}>
              Dalej
            </Button>
          ) : (
            <Button type="button" onClick={() => savePassport(true)}>
              Zapisz i dołącz Paszport do zgłoszenia
            </Button>
          )}
          {step === 3 && existing?.shared && (
            <Button type="button" variant="outline" onClick={() => savePassport(false)}>
              Cofnij udostępnienie
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate(`/app/aplikacje/${application.id}`)}
          >
            {existing?.shared ? "Przejdź do karty zgłoszenia" : "Pomiń — zostaw zwykłą aplikację"}
          </Button>
        </div>
      </div>
    </section>
  );
}

export function CandidatePassportTabContent({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const passport = state.abExperiment?.applicationPassports[application.id];
  if (!passport?.shared) {
    return (
      <div className="space-y-4">
        <h3>Paszport doświadczenia (dobrowolny)</h3>
        <p>
          Nie udostępniłeś jeszcze Paszportu w tym zgłoszeniu. Twoja zwykła aplikacja jest widoczna
          dla rekrutera na normalnych zasadach.
        </p>
        <Link
          to={`/app/aplikacje/${application.id}/paszport`}
          className={buttonVariants({ variant: "default" })}
        >
          Uzupełnij i dołącz Paszport
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>Udostępniony Paszport doświadczenia</h3>
        <Badge variant="outline" className="border-foreground bg-[var(--gui-color-1-transparent)]">
          Widoczny tylko w tym zgłoszeniu
        </Badge>
      </div>
      <PassportFacts value={passport} />
      <div className="space-y-2 border-t border-border pt-4">
        <h4 className="font-semibold">Wyróżnione fragmenty AI</h4>
        <StoryHighlights value={passport} />
      </div>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link
          to={`/app/aplikacje/${application.id}/paszport`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Edytuj Paszport
        </Link>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            run({
              type: "app_passport_save",
              applicationId: application.id,
              value: { ...passport, shared: false },
            })
          }
        >
          Cofnij udostępnienie
        </Button>
      </div>
    </div>
  );
}

export function EmployerPassportTabContent({ application }: { application: Application }) {
  const { state } = usePrototype();
  const passport = state.abExperiment?.applicationPassports[application.id];
  if (!passport?.shared) {
    return (
      <div className="space-y-3">
        <h3>Paszport doświadczenia</h3>
        <p className="text-muted-foreground">
          Kandydat nie dołączył dobrowolnego Paszportu do tego zgłoszenia. Brak Paszportu nie
          oznacza braku kompetencji i nie obniża pozycji zgłoszenia.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>Paszport doświadczenia kandydata</h3>
        <Badge variant="outline" className="border-foreground bg-[var(--gui-color-1-transparent)]">
          Deklaracja kandydata · skale 1–5 to samoocena
        </Badge>
      </div>
      <PassportFacts value={passport} />
      <div className="space-y-2 border-t border-border pt-4">
        <h4 className="font-semibold">Wyróżnione fragmenty potwierdzone przez kandydata</h4>
        <StoryHighlights value={passport} />
      </div>
    </div>
  );
}

export function CandidateNextStageBox({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const nextStage = state.abExperiment?.nextStagesScheduled[application.id];
  if (!nextStage) return null;
  return (
    <section aria-labelledby="candidate-next-stage-heading" className="record-section space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="candidate-next-stage-heading">Zaproszenie do kolejnego etapu</h3>
        <Badge
          variant="outline"
          className={
            nextStage.candidateResponse === "accepted"
              ? "border-foreground bg-[var(--gui-color-1)] font-semibold"
              : "border-foreground"
          }
        >
          {candidateStageResponseLabels[nextStage.candidateResponse]}
        </Badge>
      </div>
      <p>
        <strong>Etap:</strong> {nextStage.kind} · <strong>Proponowany termin:</strong>{" "}
        {nextStage.plannedFor}
      </p>
      <p className="record-caption">
        Potwierdzenie udziału zamyka warunek wiarygodnej kontynuacji w zabezpieczeniu testu A/B.
      </p>
      <div className="record-actions">
        <Button
          type="button"
          size="sm"
          variant={nextStage.candidateResponse === "accepted" ? "default" : "outline"}
          onClick={() =>
            run({
              type: "ab_respond_next_stage",
              applicationId: application.id,
              response: "accepted",
            })
          }
        >
          Akceptuję termin
        </Button>
        <Button
          type="button"
          size="sm"
          variant={nextStage.candidateResponse === "reschedule" ? "default" : "outline"}
          onClick={() =>
            run({
              type: "ab_respond_next_stage",
              applicationId: application.id,
              response: "reschedule",
            })
          }
        >
          Proszę o zmianę terminu
        </Button>
        <Button
          type="button"
          size="sm"
          variant={nextStage.candidateResponse === "declined" ? "destructive" : "outline"}
          onClick={() =>
            run({
              type: "ab_respond_next_stage",
              applicationId: application.id,
              response: "declined",
            })
          }
        >
          Rezygnuję z udziału
        </Button>
      </div>
    </section>
  );
}

export function RecruiterDecisionAndNextStagePanel({
  application,
  selectedReasons,
  onToggleReason,
  reasonFragment,
  onChangeFragment,
}: {
  application: Application;
  selectedReasons: ReasonCategory[];
  onToggleReason: (reason: ReasonCategory) => void;
  reasonFragment: string;
  onChangeFragment: (value: string) => void;
}) {
  const { state, run } = usePrototype();
  const savedMeta = state.abExperiment?.decisionMeta[application.id];
  const nextStage = state.abExperiment?.nextStagesScheduled[application.id];
  const credible = isCredibleContinuation(state, application);
  const [kind, setKind] = useState(nextStage?.kind ?? "Omówienie projektu z zespołem produktowym");
  const [plannedFor, setPlannedFor] = useState(
    nextStage?.plannedFor ?? "Za 5 dni, godz. 11:00 (w oknie 14 dni)",
  );
  const [statusMsg, setStatusMsg] = useState("");

  async function saveReasonOnly() {
    if (!selectedReasons.length) return;
    if (
      await run({
        type: "ab_stage_reason",
        applicationId: application.id,
        reasons: selectedReasons,
        fragment: reasonFragment,
      })
    ) {
      setStatusMsg("Zapisano powód decyzji po rozmowie.");
    }
  }

  async function scheduleStage(event: FormEvent) {
    event.preventDefault();
    if (!kind.trim() || !plannedFor.trim()) return;
    if (
      await run({
        type: "ab_schedule_next_stage",
        applicationId: application.id,
        kind: kind.trim(),
        plannedFor: plannedFor.trim(),
      })
    ) {
      setStatusMsg("Umówiono kolejny etap — kandydat może teraz potwierdzić termin.");
    }
  }

  if (
    application.stage !== "first_conversation_held" &&
    application.stage !== "continued" &&
    !savedMeta
  ) {
    return null;
  }

  return (
    <div className="record-section space-y-5">
      {(application.stage === "first_conversation_held" ||
        (application.stage === "continued" && !savedMeta)) && (
        <div className="space-y-3">
          <h3>Powód decyzji po rozmowie (wspólna lista A i B)</h3>
          <p className="record-caption">
            Ta sama lista kategorii w obu wariantach chroni eksperyment przed różnicą wywołaną samym
            formularzem.
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Kategorie powodu decyzji">
            {reasonCategories.map((category) => {
              const active = selectedReasons.includes(category);
              return (
                <Button
                  key={category}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => onToggleReason(category)}
                >
                  {reasonCategoryLabels[category]}
                </Button>
              );
            })}
          </div>
          <Field label="Wskazany fragment materiału kandydata (opcjonalnie)">
            <Input
              maxLength={500}
              value={reasonFragment}
              onChange={(event) => onChangeFragment(event.target.value)}
              placeholder="Np. samodzielny wybór zakresu pilotażu i pomiar czasu przed/po"
            />
          </Field>
          {application.stage === "continued" && !savedMeta && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedReasons.length}
              onClick={saveReasonOnly}
            >
              Zapisz powód do tej kontynuacji
            </Button>
          )}
        </div>
      )}

      {savedMeta && (
        <div className="space-y-2 rounded-[var(--gui-radius-s)] border border-border bg-muted/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Zapisany powód decyzji po rozmowie
          </p>
          <div className="flex flex-wrap gap-2">
            {savedMeta.reasons.map((category) => (
              <Badge key={category} variant="outline" className="border-foreground bg-card">
                {reasonCategoryLabels[category]}
              </Badge>
            ))}
          </div>
          {savedMeta.fragment && (
            <p className="text-sm">
              <strong>Wskazany fragment:</strong> {savedMeta.fragment}
            </p>
          )}
        </div>
      )}

      {application.events.some((event) => event.stage === "continued") && (
        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3>Kolejny etap w ciągu 14 dni (wiarygodność kontynuacji)</h3>
            <Badge
              variant="outline"
              className={
                credible
                  ? "border-foreground bg-[var(--gui-color-1)] font-semibold"
                  : "border-foreground bg-card"
              }
            >
              {credible
                ? "Wiarygodna kontynuacja zaliczona"
                : "Wymaga powodu, terminu w 14 dni i zgody kandydata"}
            </Badge>
          </div>
          {nextStage ? (
            <div className="space-y-1 text-sm">
              <p>
                <strong>Umówiony etap:</strong> {nextStage.kind}
              </p>
              <p>
                <strong>Termin:</strong> {nextStage.plannedFor}
              </p>
              <p>
                <strong>Status kandydata:</strong>{" "}
                {candidateStageResponseLabels[nextStage.candidateResponse]}
              </p>
            </div>
          ) : (
            <form onSubmit={scheduleStage} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Rodzaj kolejnego etapu">
                  <Input
                    required
                    maxLength={160}
                    value={kind}
                    onChange={(event) => setKind(event.target.value)}
                  />
                </Field>
                <Field label="Proponowany termin (w oknie 14 dni)">
                  <Input
                    required
                    maxLength={120}
                    value={plannedFor}
                    onChange={(event) => setPlannedFor(event.target.value)}
                  />
                </Field>
              </div>
              <Button type="submit" size="sm">
                Umów kolejny etap
              </Button>
            </form>
          )}
          {statusMsg && (
            <p role="status" className="text-sm font-medium">
              {statusMsg}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function EmployerAbStatusBanner({ companyId }: { companyId: string }) {
  const { state } = usePrototype();
  const variant = companyVariant(state, companyId);
  const jobs = state.jobs.filter(
    (job) => job.companyId === companyId && job.publicationStatus === "published",
  );
  const summaries = jobs.map((job) => ({ job, summary: roleShortlistSummary(state, job.id) }));
  const companyMet = summaries.some(({ summary }) => summary.met);

  return (
    <section
      aria-label="Status firmy w teście A/B"
      className="prototype-panel mb-6 space-y-4 border border-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <VariantBadge variant={variant} />
          <Badge
            variant="outline"
            className={
              companyMet
                ? "border-foreground bg-[var(--gui-color-3)] font-semibold text-foreground"
                : "border-foreground bg-card"
            }
          >
            {companyMet
              ? "Metryka główna firmy: krótka lista zebrana (1/1)"
              : "Metryka główna firmy: brak krótkiej listy (0/1)"}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground">
          Warunek roli: ≥2 decyzje continue oraz continue / zaproszenia ≥ 25% w 30 dni
        </span>
      </div>

      {summaries.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {summaries.map(({ job, summary }) => (
            <div
              key={job.id}
              className="flex flex-col justify-between gap-3 rounded-[var(--gui-radius-s)] border border-border bg-background p-4"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <strong className="text-base">{job.title}</strong>
                  <Badge variant="outline">
                    {summary.met ? "Krótka lista zebrana" : "W toku / poniżej progu"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Aplikacje: <strong>{summary.applications}</strong> · Zaproszenia:{" "}
                  <strong>{summary.invited}</strong> · Continue:{" "}
                  <strong>{summary.continued}</strong> (trafność:{" "}
                  <strong>{formatPercent(summary.continued, summary.invited)}</strong>)
                  {variant === "B" && (
                    <>
                      {" "}
                      · Paszporty: <strong>{summary.sharedPassports}</strong>
                    </>
                  )}
                </p>
              </div>
              {summary.applications > 0 && (
                <div>
                  <Link
                    to={`/app/kandydaci/porownaj/${job.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Porównaj kandydatów na tę rolę
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function RoleCandidatesComparisonPage() {
  const { jobId } = useParams();
  const { state } = usePrototype();
  const person = currentPerson(state)!;
  const job = state.jobs.find((item) => item.id === jobId && item.companyId === person.companyId);
  if (!job) return <NotFound />;
  const company = state.companies.find((item) => item.id === job.companyId)!;
  const variant = companyVariant(state, company.id);
  const summary = roleShortlistSummary(state, job.id);
  const applications = state.applications.filter((item) => item.jobId === job.id);
  const withPassports = applications.map((app) => ({
    app,
    passport: state.abExperiment?.applicationPassports[app.id] ?? emptyPassport,
  }));
  const sharedEntries = withPassports.filter((entry) => entry.passport.shared);

  return (
    <section className="prototype-section space-y-6">
      <BackLink to="/app/kandydaci">Wróć do listy kandydatów</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <VariantBadge variant={variant} />
            <Badge
              variant="outline"
              className={
                summary.met
                  ? "border-foreground bg-[var(--gui-color-3)] font-semibold"
                  : "border-foreground"
              }
            >
              {summary.met
                ? `Krótka lista zebrana (${summary.continued} continue · ${formatPercent(summary.continued, summary.invited)} trafności)`
                : `Brak krótkiej listy (${summary.continued}/2 continue · ${formatPercent(summary.continued, summary.invited)} trafności)`}
            </Badge>
          </div>
          <h1 className="mt-3">Porównanie kandydatów: {job.title}</h1>
          <p className="mt-2 text-muted-foreground">
            {company.name} · Zgłoszenia: {summary.applications} · Zaproszenia: {summary.invited} ·
            Decyzje continue: {summary.continued}
          </p>
        </div>
      </div>

      {variant === "A" ? (
        <Notice>
          <strong>Wariant A (Kontrola — obecny proces):</strong> rekruter widzi wyłącznie zwykłe
          odpowiedzi aplikacyjne, CV oraz Match Score. Paszport doświadczenia nie jest dostępny w
          tej firmie.
        </Notice>
      ) : (
        <Notice>
          <strong>Wariant B (Z Paszportem po aplikacji):</strong> oprócz zwykłych zgłoszeń rekruter
          widzi dobrowolne Paszporty udostępnione przez kandydatów (udostępniono:{" "}
          {summary.sharedPassports} z {summary.applications}). Brak Paszportu nie obniża oceny
          kandydata.
        </Notice>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {withPassports.map(({ app, passport }) => {
          const meta = state.abExperiment?.decisionMeta[app.id];
          return (
            <article key={app.id} className="prototype-panel flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-semibold">{app.candidateName}</h2>
                    <p className="text-sm text-muted-foreground">{stageLabels[app.stage]}</p>
                  </div>
                  <MatchScore score={app.score} />
                </div>
                {variant === "B" && (
                  <Badge
                    variant="outline"
                    className={
                      passport.shared
                        ? "border-foreground bg-[var(--gui-color-1-transparent)]"
                        : undefined
                    }
                  >
                    {passport.shared ? "Paszport udostępniony" : "Zwykła aplikacja (bez Paszportu)"}
                  </Badge>
                )}
                <div>
                  <h3 className="text-sm font-semibold">Zwykła odpowiedź aplikacyjna</h3>
                  <p className="mt-1 text-sm leading-relaxed">{app.answer}</p>
                </div>
                {meta && (
                  <div className="border-t border-border pt-3 text-xs">
                    <strong>Zapisany powód decyzji:</strong>{" "}
                    {meta.reasons.map((item) => reasonCategoryLabels[item]).join(", ")}
                    {meta.fragment ? ` — „${meta.fragment}”` : ""}
                  </div>
                )}
              </div>
              <div>
                <Link
                  to={`/app/kandydaci/${app.id}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Otwórz kartę i decyzję
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {variant === "B" && applications.length > 0 && (
        <section className="space-y-4" aria-labelledby="role-passport-comparison-heading">
          <div>
            <h2 id="role-passport-comparison-heading">
              Porównanie Paszportów doświadczenia (tylko Wariant B)
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Zestawienie osobistego wkładu, rezultatu i sposobu sprawdzenia wyniku. Skale 1–5 to
              samoocena kandydatów.
            </p>
          </div>

          {sharedEntries.length >= 2 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {scales.slice(0, 4).map((scale, index) => (
                <ImpactAxis
                  key={scale[0]}
                  scale={scale}
                  index={index}
                  pair={sharedEntries.slice(0, 2).map(({ app, passport }) => ({
                    id: app.id,
                    name: app.candidateName,
                    passport,
                  }))}
                />
              ))}
            </div>
          )}

          {textFields.map(([fieldKey, label]) => (
            <section key={fieldKey} className="prototype-panel space-y-3">
              <h3 className="font-semibold">{label}</h3>
              <dl className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {withPassports.map(({ app, passport }) => (
                  <div key={app.id} className="min-w-0 border-t border-border pt-3">
                    <dt className="text-sm font-semibold">{app.candidateName}</dt>
                    <dd className="mt-1 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {passport.shared
                        ? passport[fieldKey] || "Nie podano"
                        : "Nie udostępniono — zwykła aplikacja"}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          <section className="prototype-panel space-y-3">
            <h3 className="font-semibold">Wyróżnione fragmenty AI potwierdzone przez kandydata</h3>
            <dl className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {withPassports.map(({ app, passport }) => (
                <div key={app.id} className="min-w-0 border-t border-border pt-3">
                  <dt className="text-sm font-semibold">{app.candidateName}</dt>
                  <dd className="mt-1 text-sm">
                    {passport.shared ? (
                      <StoryHighlights value={passport} />
                    ) : (
                      <span className="text-muted-foreground">Nie udostępniono</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </section>
      )}
    </section>
  );
}

export function AbExperimentSimulatorPage() {
  const { state, run, reset } = usePrototype();
  const navigate = useNavigate();
  const metrics = computeAbMetrics(state);
  const brightPm = state.jobs.find((job) => job.slug === "ai-product-manager");
  const northGrowth = state.jobs.find((job) => job.slug === "growth-lead-ai-products");

  async function jumpAs(personId: string, targetPath: string) {
    if (await run({ type: "select_person", id: personId })) {
      navigate(targetPath);
    }
  }

  const demoLoaded = Boolean(state.abExperiment?.applicationPassports["app-b-anna"]);

  return (
    <section className="prototype-section space-y-6">
      <PageTitle
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => run({ type: "ab_load_demo" })}>
              {demoLoaded
                ? "Odśwież scenariusz demonstracyjny A vs B"
                : "Wczytaj gotowy scenariusz A vs B"}
            </Button>
            <Button type="button" variant="outline" onClick={() => reset()}>
              Resetuj do stanu początkowego
            </Button>
          </div>
        }
      >
        Symulacja testu A/B: Paszport doświadczenia
      </PageTitle>

      <Notice>
        Ten panel symuluje zaprojektowany test A/B na poziomie firm (losowanie 50/50 w chwili
        pierwszej publikacji roli, okno zbierania 11.01–15.02.2027, ocena 31.03.2027). Liczby
        poniżej odzwierciedlają aktualny scenariusz w przeglądarce i służą do prezentacji przepływu
        oraz zrzutów ekranu — nie są wynikami prawdziwego eksperymentu.
      </Notice>

      <section aria-labelledby="ab-metrics-heading" className="space-y-4">
        <h2 id="ab-metrics-heading">Metryki scenariusza na żywo (A vs B)</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="prototype-panel space-y-3 border border-foreground">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Metryka główna (30 dni od 1. publikacji)
            </p>
            <h3 className="text-lg font-semibold">Firmy z ≥1 rolą z krótką listą</h3>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-[var(--gui-radius-s)] border border-border bg-background p-3">
                <span className="text-xs text-muted-foreground">Wariant A (Kontrola)</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.A.firmsWithShortlist}/{metrics.A.assignedFirms} (
                  {formatPercent(metrics.A.firmsWithShortlist, metrics.A.assignedFirms)})
                </strong>
              </div>
              <div className="rounded-[var(--gui-radius-s)] border border-foreground bg-[var(--gui-color-1-transparent)] p-3">
                <span className="text-xs font-semibold">Wariant B (Paszport)</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.B.firmsWithShortlist}/{metrics.B.assignedFirms} (
                  {formatPercent(metrics.B.firmsWithShortlist, metrics.B.assignedFirms)})
                </strong>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Warunek roli: ≥2 decyzje continue oraz continue / zaproszenia ≥ 25%.
            </p>
          </article>

          <article className="prototype-panel space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Zabezpieczenie 1 (30 dni)
            </p>
            <h3 className="text-lg font-semibold">Ukończenie aplikacji kandydatów</h3>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-[var(--gui-radius-s)] border border-border bg-background p-3">
                <span className="text-xs text-muted-foreground">Wariant A</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.A.submittedApps}/{metrics.A.startedApps} (
                  {formatPercent(metrics.A.submittedApps, metrics.A.startedApps)})
                </strong>
              </div>
              <div className="rounded-[var(--gui-radius-s)] border border-border bg-background p-3">
                <span className="text-xs text-muted-foreground">Wariant B</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.B.submittedApps}/{metrics.B.startedApps} (
                  {formatPercent(metrics.B.submittedApps, metrics.B.startedApps)})
                </strong>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Złożone / rozpoczęte aplikacje (ochrona powracających kandydatów).
            </p>
          </article>

          <article className="prototype-panel space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Zabezpieczenie 2 (do 44 dni)
            </p>
            <h3 className="text-lg font-semibold">Wiarygodność kontynuacji</h3>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-[var(--gui-radius-s)] border border-border bg-background p-3">
                <span className="text-xs text-muted-foreground">Wariant A</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.A.credibleCount}/{metrics.A.continuedCount} (
                  {formatPercent(metrics.A.credibleCount, metrics.A.continuedCount)})
                </strong>
              </div>
              <div className="rounded-[var(--gui-radius-s)] border border-border bg-background p-3">
                <span className="text-xs text-muted-foreground">Wariant B</span>
                <strong className="mt-1 block text-2xl">
                  {metrics.B.credibleCount}/{metrics.B.continuedCount} (
                  {formatPercent(metrics.B.credibleCount, metrics.B.continuedCount)})
                </strong>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Continue z powodem, umówionym etapem w 14 dni i akceptacją kandydata.
            </p>
          </article>
        </div>
      </section>

      <section aria-labelledby="ab-diagnostics-heading" className="prototype-panel space-y-3">
        <h2 id="ab-diagnostics-heading">Diagnostyka ekspozycji, AI i przenikania kandydatów</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-xs text-muted-foreground">Adopcja Paszportu w B</span>
            <strong className="mt-1 block text-xl">
              {metrics.diagnosticsB.sharedPassports}/{metrics.diagnosticsB.totalAppsB} aplikacji (
              {formatPercent(metrics.diagnosticsB.sharedPassports, metrics.diagnosticsB.totalAppsB)}
              )
            </strong>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Role w B z ≥2 Paszportami</span>
            <strong className="mt-1 block text-xl">
              {metrics.diagnosticsB.bJobsWith2Passports}/{metrics.diagnosticsB.totalJobsB} ról
            </strong>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Sugestie AI w B</span>
            <strong className="mt-1 block text-xl">
              {metrics.diagnosticsB.aiAccepted} potw. · {metrics.diagnosticsB.aiEdited} edyt. ·{" "}
              {metrics.diagnosticsB.aiRejected} odrz.
            </strong>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">
              Aplikacje w A od kandydatów obecnych w B
            </span>
            <strong className="mt-1 block text-xl">
              {metrics.diagnosticsB.spilloverAppsInA}/{metrics.diagnosticsB.totalAppsA} (Paszport
              izolowany)
            </strong>
          </div>
        </div>
      </section>

      <section aria-labelledby="ab-assignment-heading" className="space-y-3">
        <h2 id="ab-assignment-heading">
          Losowy podział firm 50/50 (w chwili pierwszej publikacji roli)
        </h2>
        <div className="space-y-3">
          {state.companies.map((company) => {
            const variant = companyVariant(state, company.id);
            const assignedAt = companyFirstPublicationAt(state, company.id);
            const jobs = state.jobs.filter(
              (job) => job.companyId === company.id && job.publicationStatus === "published",
            );
            const hasShortlist = jobs.some((job) => roleShortlistSummary(state, job.id).met);
            return (
              <article
                key={company.id}
                className="prototype-panel flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-lg">{company.name}</strong>
                    <VariantBadge variant={variant} />
                    <Badge variant="outline">
                      {hasShortlist ? "Krótka lista: TAK" : "Krótka lista: NIE"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Opublikowane role: {jobs.length} · Pierwsza publikacja:{" "}
                    {assignedAt ? assignedAt.slice(0, 10) : "brak (nie wchodzi do mianownika)"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2" aria-label={`Wariant firmy ${company.name}`}>
                  {(["A", "B"] as const).map((option) => (
                    <Button
                      key={option}
                      type="button"
                      size="sm"
                      variant={variant === option ? "default" : "outline"}
                      aria-pressed={variant === option}
                      onClick={() =>
                        run({ type: "ab_set_variant", companyId: company.id, variant: option })
                      }
                    >
                      Ustaw {option}
                    </Button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="ab-screenshots-heading" className="space-y-3">
        <h2 id="ab-screenshots-heading">
          Szybkie przejścia do ekranów prezentacji (do screenshotów)
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">1 · Kandydat w Wariancie B</Badge>
              <h3 className="mt-2 font-semibold">Zaproszenie do Paszportu po wysłaniu aplikacji</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Konto Anny Kowalskiej z wysłanym zgłoszeniem do BrightLabs i dobrowolnym krokiem
                Paszportu.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                jumpAs("candidate-anna", "/app/aplikacje?wyslano=1&nowa=app-b-anna-ops")
              }
            >
              Otwórz ekran po aplikacji (B)
            </Button>
          </article>

          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">2 · Edytor Paszportu i AI (B)</Badge>
              <h3 className="mt-2 font-semibold">4 kroki Paszportu przypisanego do zgłoszenia</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Osobisty wkład, rezultat, ocena sugestii AI i udostępnienie wyłącznie do tej roli.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => jumpAs("candidate-anna", "/app/aplikacje/app-b-anna/paszport")}
            >
              Otwórz Paszport zgłoszenia
            </Button>
          </article>

          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">3 · Rekruter w Wariancie A (Kontrola)</Badge>
              <h3 className="mt-2 font-semibold">Porównanie kandydatów bez Paszportu</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Northstar Health (Tomasz Zieliński): zwykłe odpowiedzi, 3 zaproszenia i tylko 1
                continue — brak krótkiej listy.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                jumpAs(
                  "employer-northstar",
                  northGrowth ? `/app/kandydaci/porownaj/${northGrowth.id}` : "/app/kandydaci",
                )
              }
            >
              Otwórz porównanie w A
            </Button>
          </article>

          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">4 · Rekruter w Wariancie B (Paszport)</Badge>
              <h3 className="mt-2 font-semibold">Porównanie kandydatów z Paszportami</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                BrightLabs (Karolina Wiśniewska): 2 udostępnione Paszporty + 1 zwykłe zgłoszenie,
                krótka lista zebrana (2/2 continue).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                jumpAs(
                  "employer-brightlabs",
                  brightPm ? `/app/kandydaci/porownaj/${brightPm.id}` : "/app/kandydaci",
                )
              }
            >
              Otwórz porównanie w B
            </Button>
          </article>

          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">5 · Decyzja po rozmowie i 14 dni</Badge>
              <h3 className="mt-2 font-semibold">Powód continue i umówienie kolejnego etapu</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Karta kandydatki u rekruterki z zakładką Paszport, wspólną listą powodów i
                wiarygodną kontynuacją.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => jumpAs("employer-brightlabs", "/app/kandydaci/app-b-anna")}
            >
              Otwórz kartę decyzji rekrutera
            </Button>
          </article>

          <article className="prototype-panel flex flex-col justify-between gap-4">
            <div>
              <Badge variant="outline">6 · Zabezpieczenie po stronie kandydata</Badge>
              <h3 className="mt-2 font-semibold">Potwierdzenie udziału w kolejnym etapie</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Widok Anny Kowalskiej z zaakceptowanym terminem 2. etapu oraz izolacją Paszportu od
                firmy w A.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => jumpAs("candidate-anna", "/app/aplikacje/app-b-anna")}
            >
              Otwórz potwierdzenie kandydata
            </Button>
          </article>
        </div>
      </section>
    </section>
  );
}
