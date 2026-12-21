import { useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormSelect } from "@/components/ui/form-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Notice, PageTitle } from "./shell";
import { Field } from "./workspace";
import { usePrototype } from "./store";
import posthog from "posthog-js";
import {
  decisionSchema,
  passportCases,
  passportPaths,
  pathSchema,
  storyTitleLimit,
  type Passport,
  type StorySource,
} from "./passport-data";

const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

export const textFields = [
  ["context", "Kontekst pracy"],
  ["contribution", "Twój osobisty wkład"],
  ["outcome", "Rezultat"],
  ["evidence", "Jak sprawdzono rezultat i czego nie ustalono?"],
] as const;
export const storyTitles: Record<keyof typeof passportPaths, Record<StorySource, string>> = {
  build: {
    context: "Od czego zaczęła się praca nad rozwiązaniem?",
    contribution: "Jak powstało rozwiązanie?",
    outcome: "Co wyszło w praktyce?",
    evidence: "Jak sprawdzono jakość?",
  },
  apply: {
    context: "Jak wyglądała codzienna praca?",
    contribution: "Jak wykorzystano AI w praktyce?",
    outcome: "Co zmieniło się w pracy?",
    evidence: "Jak sprawdzono efekt zmiany?",
  },
  lead: {
    context: "Od jakiej sytuacji zaczął się projekt?",
    contribution: "Jak praca przeszła od planu do działania?",
    outcome: "Co zmieniło się po wdrożeniu?",
    evidence: "Co pomiar pokazał, a czego nie?",
  },
};
export const scales = [
  [
    "Osobisty wkład",
    "Pojedyncze zadanie",
    "Wycinek ze wsparciem",
    "Samodzielny obszar pracy",
    "Prowadzenie obszaru i współdecydowanie",
    "Odpowiedzialność za cały projekt",
  ],
  [
    "Zasięg efektu",
    "Jedno stanowisko",
    "Jeden zespół",
    "Kilka zespołów lub lokalizacji",
    "Cały dział",
    "Cała organizacja",
  ],
  [
    "Wielkość zmiany",
    "Brak zmiany",
    "Niewielka zmiana",
    "Wyraźna zmiana",
    "Duża zmiana ważnego wyniku",
    "Rozwiązanie głównego problemu",
  ],
  [
    "Trwałość efektu",
    "Jednorazowy efekt",
    "Powtarzalny w pilotażu",
    "Co najmniej miesiąc",
    "Co najmniej trzy miesiące",
    "Co najmniej pół roku",
  ],
  [
    "Potwierdzenie rezultatu",
    "Własna obserwacja",
    "Opinie lub przykłady",
    "Pomiar bez punktu odniesienia",
    "Porównanie z wcześniejszym stanem lub inną metodą",
    "Porównanie potwierdzone niezależnym pomiarem",
  ],
] as const;
const textAreas = textFields.map(([id, label]) => ({
  id,
  label,
  read: (value: Passport) => value[id] || "Nie podano",
}));
const scalePoints = [1, 2, 3, 4, 5] as const;
function impactLabel(value: number, levels: readonly string[]) {
  return value ? `${value}/5 · ${levels[value - 1]}` : "Nie podano";
}
const choices = { none: "Nie zapraszam nikogo", more: "Potrzebuję dodatkowych informacji" };
function decisionLabel(value: string) {
  if (value === "none" || value === "more") return choices[value];
  return `Zapraszam: ${passportCases.find((item) => item.id === value)?.name}`;
}

export function PassportFacts({ value }: { value: Passport }) {
  return (
    <dl className="space-y-3 break-words">
      {textAreas.map(({ id, label, read }) => (
        <div key={id}>
          <dt className="font-semibold">{label}</dt>
          <dd className="whitespace-pre-wrap">{read(value)}</dd>
        </div>
      ))}
      {scales.map(([label, ...levels], index) => (
        <div key={label}>
          <dt className="font-semibold">{label}</dt>
          <dd>{impactLabel(value.impact[index], levels)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ImpactAxis({
  scale,
  index,
  pair,
}: {
  scale: (typeof scales)[number];
  index: number;
  pair: { id: string; name: string; passport: Passport }[];
}) {
  const [label, ...levels] = scale;
  const entries = pair.map(({ id, name, passport }) => ({
    id,
    name,
    shared: passport.shared,
    value: passport.shared ? passport.impact[index] : 0,
  }));
  const titleId = `passport-impact-${index}`;
  const plotLabel = ({ name, value }: (typeof entries)[number]) =>
    value ? (
      <span
        className={`min-w-0 text-xs font-semibold [overflow-wrap:anywhere] sm:text-sm ${
          value === 1 ? "text-left" : value === 5 ? "text-right" : "text-center"
        }`}
        style={{ gridColumn: `${Math.min(3, Math.max(1, value - 1))} / span 3` }}
      >
        {name}
      </span>
    ) : null;
  return (
    <section className="prototype-panel min-w-0 space-y-3" aria-labelledby={titleId}>
      <h3 id={titleId} className="font-semibold">
        {label}
      </h3>
      <div aria-hidden="true" className="space-y-1">
        <div className="grid min-h-5 grid-cols-5 items-end">
          {entries[0] && plotLabel(entries[0])}
        </div>
        <div className="relative grid h-6 grid-cols-5">
          <div className="absolute inset-x-[10%] top-1/2 border-t border-foreground" />
          {scalePoints.map((point) => (
            <span
              key={point}
              className="z-0 row-start-1 h-2 w-px place-self-center bg-foreground"
              style={{ gridColumnStart: point }}
            />
          ))}
          {entries.map(({ id, value }, lane) =>
            value ? (
              <span
                key={id}
                data-impact-point={value}
                className={`z-10 row-start-1 size-3 justify-self-center rounded-full border border-foreground ${
                  lane === 0 ? "self-start bg-primary" : "self-end bg-foreground"
                }`}
                style={{ gridColumnStart: value }}
              />
            ) : null,
          )}
        </div>
        <div className="grid min-h-5 grid-cols-5">{entries[1] && plotLabel(entries[1])}</div>
        <div className="grid grid-cols-5 text-center text-xs text-muted-foreground">
          {scalePoints.map((point) => (
            <span key={point}>{point}</span>
          ))}
        </div>
      </div>
      <dl className="grid gap-2 border-t border-border pt-3 text-sm sm:grid-cols-2 sm:gap-4">
        {entries.map(({ id, name, shared, value }) => (
          <div key={id} className="min-w-0">
            <dt className="font-semibold">{name}</dt>
            <dd>{shared ? impactLabel(value, levels) : "Nie udostępniono"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function confirmedStories(value: Passport) {
  return textFields.flatMap(([source]) => {
    const choice = value.storyChoices[source];
    return choice?.status === "confirmed" && value[source].trim()
      ? [{ source, title: choice.title }]
      : [];
  });
}

export function StoryHighlights({ value }: { value: Passport }) {
  const stories = confirmedStories(value);
  return stories.length ? (
    <ul className="list-disc space-y-1 pl-5 [overflow-wrap:anywhere]">
      {stories.map(({ source, title }) => (
        <li key={source}>{title}</li>
      ))}
    </ul>
  ) : (
    <p className="text-muted-foreground">Nie wyróżniono żadnego fragmentu.</p>
  );
}

export function StorySuggestion({
  title,
  quote,
  choice,
  onChoice,
}: {
  title: string;
  quote: string;
  choice: Passport["storyChoices"][StorySource];
  onChoice: (choice: NonNullable<Passport["storyChoices"][StorySource]>) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const heading = choice?.status === "confirmed" ? choice.title : title;
  return (
    <article className="prototype-panel space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{heading}</h3>
        <Badge
          variant="outline"
          className={choice ? "bg-primary font-semibold text-primary-foreground" : undefined}
          role="status"
        >
          {choice?.status === "confirmed"
            ? choice.title === title
              ? "Potwierdzone"
              : "Edytowane i potwierdzone"
            : choice?.status === "rejected"
              ? "Odrzucone"
              : "Do sprawdzenia"}
        </Badge>
      </div>
      <blockquote className="whitespace-pre-wrap border-l border-border pl-3 [overflow-wrap:anywhere]">
        {quote}
      </blockquote>
      {draft === null ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={choice?.status === "confirmed"}
            onClick={() => onChoice({ status: "confirmed", title: heading })}
          >
            Potwierdzam
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setError(false);
              setDraft(heading);
            }}
          >
            Edytuję
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={choice?.status === "rejected"}
            onClick={() => onChoice({ status: "rejected" })}
          >
            Odrzucam
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Field label="Własny tytuł fragmentu">
            <Input
              value={draft}
              maxLength={storyTitleLimit}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(false);
              }}
            />
          </Field>
          {error && (
            <p className="error-message" role="alert">
              Wpisz tytuł fragmentu.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!draft.trim()) {
                  setError(true);
                  return;
                }
                onChoice({ status: "confirmed", title: draft.trim() });
                setDraft(null);
              }}
            >
              Zapisz i potwierdź
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setDraft(null)}>
              Anuluj
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

export function CandidatePassport() {
  const [id, setId] = useState(passportCases[0].id);
  return (
    <section className="prototype-section max-w-4xl">
      <PageTitle>Paszport doświadczenia</PageTitle>
      <div className="prototype-panel prototype-form">
        <Field label="Konto w sesji testowej">
          <FormSelect
            ariaLabel="Konto w sesji testowej"
            value={id}
            onValueChange={setId}
            options={passportCases.map((item) => ({
              value: item.id,
              label: `${item.name} · ${passportPaths[item.path].label}`,
            }))}
          />
        </Field>
        <PassportEditor key={id} id={id} />
      </div>
    </section>
  );
}

function PassportEditor({ id }: { id: string }) {
  const { state, run } = usePrototype();
  const item = passportCases.find((candidate) => candidate.id === id)!;
  const savedPassport = state.passports[id] ?? item.initial;
  const [value, setValue] = useState(savedPassport);
  const [step, setStep] = useState(0);
  const [confirmation, setConfirmation] = useState("");
  const banner = useRef<HTMLDivElement>(null);
  const steps = ["Przykład pracy", "Twój wkład", "Sugestie AI", "Udostępnij"];
  const change = (patch: Partial<Passport>) => {
    setValue((previous) => ({ ...previous, ...patch }));
    setConfirmation("");
  };
  const field = ([key, label]: (typeof textFields)[number]) => (
    <Field key={key} label={label}>
      <Textarea
        maxLength={2000}
        value={value[key]}
        onChange={(event) => {
          const storyChoices = { ...value.storyChoices };
          delete storyChoices[key];
          change({ [key]: event.target.value, storyChoices });
        }}
      />
    </Field>
  );
  async function save(shared: boolean) {
    if (
      await run({
        type: "passport_save",
        caseId: id,
        value: { ...(shared ? value : savedPassport), shared },
      })
    ) {
      if (posthogToken) posthog.capture(shared ? "passport_shared" : "passport_unshared");
      setConfirmation(
        shared
          ? "Zapisano. Rekruter widzi Paszport w tej przeglądarce."
          : "Zapisano. Paszport nie jest udostępniony.",
      );
      banner.current?.scrollIntoView({ block: "center" });
    }
  }
  return (
    <>
      <div className="flex flex-wrap gap-2" aria-label="Kroki Paszportu">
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
      {step === 0 && field(textFields[0])}
      {step === 1 && (
        <>
          {textFields.slice(1).map(field)}
          <p className="text-muted-foreground">
            Skale są opcjonalne. Opisz faktyczny efekt, nie plany.
          </p>
          {scales.map(([label, ...levels], index) => (
            <Field label={label} key={label}>
              <input
                type="range"
                className="accent-primary"
                min={0}
                max={5}
                value={value.impact[index]}
                aria-label={label}
                aria-valuetext={levels[value.impact[index] - 1] ?? "Nie podano"}
                onChange={(event) =>
                  change({
                    impact: value.impact.map((number, position) =>
                      position === index ? event.target.valueAsNumber : number,
                    ),
                  })
                }
              />
              <span>{levels[value.impact[index] - 1] ?? "Nie podano"}</span>
            </Field>
          ))}
        </>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <p>
            Wyróżnij fragmenty, które dobrze pokazują Twoją pracę. Podpowiedzi opierają się na Twoim
            opisie, nie na wymaganiach z oferty.
          </p>
          <p className="text-sm text-muted-foreground">
            Sugestie w tym prototypie są symulowane. Możesz je też pominąć.
          </p>
          {textFields.map(
            ([key]) =>
              value[key].trim() && (
                <StorySuggestion
                  key={key}
                  title={storyTitles[item.path][key]}
                  quote={value[key]}
                  choice={value.storyChoices[key]}
                  onChoice={(choice) =>
                    change({ storyChoices: { ...value.storyChoices, [key]: choice } })
                  }
                />
              ),
          )}
          {!textFields.some(([key]) => value[key].trim()) && (
            <Notice>Uzupełnij opis pracy, aby zobaczyć podpowiedzi.</Notice>
          )}
        </div>
      )}
      {step === 3 && (
        <>
          <div ref={banner}>
            {confirmation && (
              <Notice>
                <strong>{confirmation}</strong>
              </Notice>
            )}
          </div>
          <PassportFacts value={value} />
          <div className="space-y-2">
            <h3 className="font-semibold">Wyróżnione fragmenty historii</h3>
            <StoryHighlights value={value} />
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {step > 0 && (
          <Button variant="outline" type="button" onClick={() => setStep(step - 1)}>
            Wstecz
          </Button>
        )}
        <Button type="button" onClick={() => (step === 3 ? save(true) : setStep(step + 1))}>
          {step === 3 ? "Zapisz i udostępnij Paszport" : "Dalej"}
        </Button>
        {step === 3 && savedPassport.shared && (
          <Button variant="outline" type="button" onClick={() => save(false)}>
            Cofnij udostępnienie
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Używaj tylko fikcyjnych danych. Zmiany zapisują się po ostatnim kroku.
      </p>
    </>
  );
}

export function RecruiterPassport() {
  const [params, setParams] = useSearchParams();
  const parsed = pathSchema.safeParse(params.get("sciezka"));
  const path = parsed.success ? parsed.data : "build";
  const variant = params.get("wariant") === "paszport" ? "passport" : "standard";
  return (
    <section className="prototype-section space-y-5">
      <PageTitle>Porównaj zgłoszenia</PageTitle>
      <div className="flex flex-wrap gap-2" aria-label="Wariant porównania">
        {(["standard", "passport"] as const).map((item) => (
          <Link
            key={item}
            className={buttonVariants({ variant: item === variant ? "default" : "outline" })}
            aria-current={item === variant ? "page" : undefined}
            to={`?sciezka=${path}&wariant=${item === "passport" ? "paszport" : "standard"}`}
          >
            {item === "passport" ? "Z Paszportem" : "Bez Paszportu"}
          </Link>
        ))}
      </div>
      <Field label="Ścieżka">
        <FormSelect
          ariaLabel="Ścieżka"
          value={path}
          onValueChange={(value) => {
            setParams({
              sciezka: value,
              wariant: variant === "passport" ? "paszport" : "standard",
            });
          }}
          options={Object.entries(passportPaths).map(([value, item]) => ({
            value,
            label: item.label,
          }))}
        />
      </Field>
      <Comparison key={`${path}-${variant}`} path={path} variant={variant} />
    </section>
  );
}

function Comparison({
  path,
  variant,
}: {
  path: keyof typeof passportPaths;
  variant: "standard" | "passport";
}) {
  const { state, run } = usePrototype();
  const pair = passportCases
    .filter((item) => item.path === path)
    .map((item) => ({ ...item, passport: state.passports[item.id] ?? item.initial }));
  const available = pair.every((item) => item.passport.shared);
  const comparisonAreas = [
    ...textAreas,
    ...(pair.some(({ passport }) => passport.shared && confirmedStories(passport).length)
      ? [
          {
            id: "stories",
            label: "Wyróżnione fragmenty historii",
            read: (value: Passport) => <StoryHighlights value={value} />,
          },
        ]
      : []),
  ];
  const [started] = useState(() => performance.now());
  const [selection, setSelection] = useState({ choice: "", seconds: 0 });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [satisfaction, setSatisfaction] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = decisionSchema.safeParse({
      path,
      variant,
      ...selection,
      reason: form.get("reason"),
      gap: form.get("gap"),
      ease: Number(form.get("ease")),
      satisfaction: variant === "passport" ? Number(form.get("satisfaction")) : null,
    });
    if (!parsed.success) {
      setError(
        "Wskaż decyzję, uzasadnij ją i podaj oceny. Jeśli prosisz o informacje, napisz, czego brakuje.",
      );
      return;
    }
    setError("");
    if (await run({ type: "passport_decision", value: parsed.data })) {
      if (posthogToken)
        posthog.capture("recruiting_decision_saved", {
          comparison_path: path,
          comparison_variant: variant,
          decision_type:
            parsed.data.choice === "none" || parsed.data.choice === "more"
              ? parsed.data.choice
              : "interview",
        });
      setSaved(true);
    }
  }
  return (
    <>
      <div className="prototype-panel">
        <Badge>{passportPaths[path].label}</Badge>
        <h2 className="my-2">Zadanie rekrutacyjne</h2>
        <p>{passportPaths[path].brief}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {pair.map((item) => (
          <article className="prototype-panel min-w-0 space-y-4" key={item.id}>
            <h2>{item.name}</h2>
            <div>
              <h3 className="font-semibold">Zgłoszenie</h3>
              <p>{item.application}</p>
            </div>
            {variant === "passport" && !item.passport.shared && (
              <p className="text-muted-foreground">Paszport nie został udostępniony.</p>
            )}
          </article>
        ))}
      </div>
      {variant === "passport" && pair.some((item) => item.passport.shared) && (
        <section className="space-y-3" aria-labelledby="passport-comparison-title">
          <h2 id="passport-comparison-title">Paszport doświadczenia</h2>
          <p className="text-sm text-muted-foreground">
            Skale 1–5 pokazują samoocenę kandydatów, nie ocenę rekrutera.
          </p>
          {scales.map((scale, index) => (
            <ImpactAxis key={scale[0]} scale={scale} index={index} pair={pair} />
          ))}
          {comparisonAreas.map(({ id, label, read }) => (
            <section
              key={id}
              className="prototype-panel space-y-4"
              aria-labelledby={`passport-area-${id}`}
            >
              <h3 id={`passport-area-${id}`} className="font-semibold">
                {label}
              </h3>
              <dl className="grid gap-4 md:grid-cols-2 md:gap-6">
                {pair.map(({ id, name, passport }) => (
                  <div key={id} className="min-w-0 border-t border-border pt-3">
                    <dt className="text-sm font-semibold">{name}</dt>
                    <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {passport.shared ? read(passport) : "Nie udostępniono"}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </section>
      )}
      {variant === "passport" && !available ? (
        <Notice>Do tej próby potrzebne są dwa udostępnione Paszporty.</Notice>
      ) : (
        <form className="prototype-panel prototype-form" onSubmit={submit}>
          <h2>Decyzja o rozmowie</h2>
          <fieldset className="space-y-2" disabled={saved}>
            <legend className="mb-2">Co robisz dalej?</legend>
            {[...pair.map((item) => item.id), "none", "more"].map((choice) => (
              <label key={choice} className="flex items-start gap-2">
                <input
                  type="radio"
                  name="choice"
                  value={choice}
                  checked={selection.choice === choice}
                  onChange={() =>
                    setSelection({ choice, seconds: (performance.now() - started) / 1000 })
                  }
                />
                {decisionLabel(choice)}
              </label>
            ))}
          </fieldset>
          <Field label="Co zaważyło na decyzji?">
            <Textarea name="reason" maxLength={2000} disabled={saved} />
          </Field>
          <Field label="Czego jeszcze potrzebujesz się dowiedzieć?">
            <Textarea name="gap" maxLength={2000} disabled={saved} />
          </Field>
          <Field label="Jak łatwe było porównanie? (1–7)">
            <FormSelect
              ariaLabel="Jak łatwe było porównanie?"
              name="ease"
              disabled={saved}
              options={scaleOptions(7)}
            />
          </Field>
          {variant === "passport" && (
            <Field label="Zadowolenie z Paszportu (1–5)">
              <input
                type="range"
                className="accent-primary"
                min={0}
                max={5}
                name="satisfaction"
                value={satisfaction}
                disabled={saved}
                aria-label="Zadowolenie z Paszportu"
                aria-valuetext={satisfaction ? `${satisfaction} z 5` : "Nie wybrano oceny"}
                onChange={(event) => setSatisfaction(event.target.valueAsNumber)}
              />
              <output>{satisfaction ? `${satisfaction}/5` : "Nie wybrano oceny"}</output>
            </Field>
          )}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          {saved ? (
            <Notice>Zapisano decyzję. Nikt nie otrzyma wiadomości.</Notice>
          ) : (
            <div>
              <Button type="submit">Zapisz decyzję</Button>
            </div>
          )}
        </form>
      )}
    </>
  );
}

const scaleOptions = (max: number) =>
  Array.from({ length: max }, (_, index) => ({
    value: String(index + 1),
    label: String(index + 1),
  }));
function duration(seconds: number) {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)} min ${rounded % 60} s`;
}

export function PassportAdmin() {
  const { state } = usePrototype();
  const records = state.passportDecisions;
  const average = (variant: "standard" | "passport") => {
    const matching = records.filter((record) => record.variant === variant);
    return matching.length
      ? `${duration(matching.reduce((sum, record) => sum + record.seconds, 0) / matching.length)} (decyzje: ${matching.length})`
      : "Brak zapisanych decyzji";
  };
  return (
    <section className="prototype-section space-y-5">
      <PageTitle>Wyniki sesji Paszportu</PageTitle>
      <section className="prototype-panel space-y-3">
        <h2>Czas do decyzji o rozmowie</h2>
        <p>
          <strong>Z Paszportem:</strong> {average("passport")}
        </p>
        <p>
          <strong>Bez Paszportu:</strong> {average("standard")}
        </p>
        <p className="text-muted-foreground">
          Przykład syntetyczny: 5 min 15 s z Paszportem i 7 min 30 s bez niego. Nie wliczamy go do
          zapisanych pomiarów. Sam czas nie mierzy jakości decyzji.
        </p>
      </section>
      {records.map((record) => (
        <article className="prototype-panel space-y-2 break-words" key={record.id}>
          <Badge>
            {passportPaths[record.path].label} ·{" "}
            {record.variant === "passport" ? "Z Paszportem" : "Bez Paszportu"}
          </Badge>
          <h2>{decisionLabel(record.choice)}</h2>
          <p>
            <strong>Uzasadnienie:</strong> {record.reason}
          </p>
          {record.gap && (
            <p>
              <strong>Do sprawdzenia:</strong> {record.gap}
            </p>
          )}
          <p>
            {duration(record.seconds)} · Łatwość {record.ease}/7
            {record.satisfaction !== null && ` · Zadowolenie ${record.satisfaction}/5`}
          </p>
        </article>
      ))}
    </section>
  );
}
