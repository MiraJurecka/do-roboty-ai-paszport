import { z } from "zod";
import marketplace from "./data/marketplace.json" with { type: "json" };
import people from "./data/people.json" with { type: "json" };
import type { JobWithCompany } from "@/features/jobs/types";
import { isSafeLocalLogoPath } from "@/features/jobs/company-logos";
import {
  decisionSchema,
  passportCases,
  passportRecordSchema,
  passportSchema,
  type Passport,
  type PassportDecision,
} from "./passport-data";

const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
const shortText = z.string().trim().min(1).max(200);
const text = z.string().trim().max(12000);
export const MIN_APPLICATION_ANSWER_LENGTH = 20;
const companySchema = z.object({
  id,
  slug: id,
  name: shortText,
  summary: text,
  description: text,
  websiteUrl: z.string().max(500),
  location: shortText,
  sizeLabel: shortText,
  logoUrl: z.string().max(500).refine(isSafeLocalLogoPath).optional(),
});
export const jobSchema = z
  .object({
    id,
    slug: id,
    companyId: id,
    title: shortText,
    summary: text.min(10),
    description: text.min(30),
    category: z.enum(["build", "apply", "lead"]),
    function: z.enum(["product", "engineering", "data", "design", "marketing", "operations"]),
    remoteStatus: z.enum(["onsite", "hybrid", "remote"]),
    locations: z.array(shortText).min(1).max(10),
    coordinates: z
      .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
      .optional(),
    seniority: z.enum(["junior", "mid", "senior", "lead"]),
    contract: z.enum(["employment", "b2b", "mandate"]),
    salaryMin: z.number().nonnegative().optional(),
    salaryMax: z.number().nonnegative().optional(),
    salaryCurrency: z.enum(["PLN", "EUR"]).optional(),
    salaryPeriod: z.enum(["month", "year"]).optional(),
    salaryKind: z.enum(["gross", "net"]).optional(),
    publicationStatus: z.enum(["draft", "review", "published", "hidden", "expired", "archived"]),
    publishedAt: z.iso.datetime(),
    expiryAt: z.iso.datetime(),
    verificationStatus: z.enum(["unverified", "editorial", "employer_verified"]),
    sourceBrief: text.optional(),
    generatedDescription: text.optional(),
  })
  .refine(
    (job) =>
      job.salaryMin === undefined || job.salaryMax === undefined || job.salaryMin <= job.salaryMax,
    { path: ["salaryMax"], message: "Salary maximum must not be below minimum" },
  );
export const profileSchema = z.object({
  name: shortText,
  headline: shortText,
  bio: text,
  location: shortText,
});
const personSchema = profileSchema.extend({
  id,
  role: z.enum(["candidate", "employer", "operator"]),
  companyId: id.optional(),
  cv: text,
  exampleScore: z.number().int().min(0).max(100),
  exampleSummary: text,
});
export const stages = [
  "submitted",
  "reviewed",
  "interview_invited",
  "first_conversation_held",
  "continued",
  "rejected",
  "withdrawn",
  "hired",
] as const;
export type Stage = (typeof stages)[number];
export const stageLabels: Record<Stage, string> = {
  submitted: "Aplikacja wysłana",
  reviewed: "W przeglądzie",
  interview_invited: "Zaproszenie na rozmowę",
  first_conversation_held: "Pierwsza rozmowa odbyta",
  continued: "Kolejny etap",
  rejected: "Proces zakończony",
  withdrawn: "Wycofana",
  hired: "Zatrudnienie",
};
export const nextStages: Record<Stage, Stage[]> = {
  submitted: ["reviewed", "rejected"],
  reviewed: ["interview_invited", "rejected"],
  interview_invited: ["first_conversation_held", "rejected"],
  first_conversation_held: ["continued", "rejected"],
  continued: ["hired", "rejected"],
  rejected: [],
  withdrawn: [],
  hired: [],
};
const applicationSchema = z.object({
  id,
  candidateId: id,
  jobId: id,
  companyId: id,
  jobTitle: shortText,
  candidateName: shortText,
  cv: text.min(20),
  answer: text.min(MIN_APPLICATION_ANSWER_LENGTH),
  sourceNotes: text,
  generatedAnswer: text,
  score: z.number().int().min(0).max(100),
  summary: text,
  stage: z.enum(stages),
  events: z
    .array(z.object({ stage: z.enum(stages), at: z.iso.datetime(), note: text }))
    .min(1)
    .max(30),
});
const draftSchema = z.object({
  candidateId: id,
  jobId: id,
  notes: text,
  generated: text,
  answer: text,
});
const stateContentSchema = z.object({
  activePersonId: id.nullable(),
  companies: z.array(companySchema).min(1).max(200),
  jobs: z.array(jobSchema).min(1).max(1000),
  people: z.array(personSchema).min(1).max(100),
  applications: z.array(applicationSchema).max(2000),
  saved: z.array(z.object({ candidateId: id, jobId: id })).max(5000),
  drafts: z.array(draftSchema).max(1000),
});
function validateState(s: z.infer<typeof stateContentSchema>, ctx: z.RefinementCtx) {
  const problem = (message: string) => ctx.addIssue({ code: "custom", message });
  for (const list of [s.companies, s.jobs, s.people, s.applications]) {
    if (new Set(list.map((x) => x.id)).size !== list.length) problem("Duplicate identifiers");
  }
  if (
    new Set(s.jobs.map((x) => x.slug)).size !== s.jobs.length ||
    new Set(s.companies.map((x) => x.slug)).size !== s.companies.length
  )
    problem("Duplicate slugs");
  const companyIds = new Set(s.companies.map((x) => x.id));
  const jobs = new Map(s.jobs.map((x) => [x.id, x]));
  const candidates = new Set(s.people.filter((x) => x.role === "candidate").map((x) => x.id));
  if (s.activePersonId !== null && !s.people.some((x) => x.id === s.activePersonId))
    problem("Unknown active person");
  for (const p of s.people)
    if (p.role === "employer" && (!p.companyId || !companyIds.has(p.companyId)))
      problem("Unknown employer company");
  for (const j of s.jobs) if (!companyIds.has(j.companyId)) problem("Unknown job company");
  const keys = new Set<string>();
  for (const a of s.applications) {
    const key = `${a.candidateId}:${a.jobId}`;
    if (
      !candidates.has(a.candidateId) ||
      jobs.get(a.jobId)?.companyId !== a.companyId ||
      keys.has(key)
    )
      problem("Invalid application reference");
    keys.add(key);
    if (a.events[0]?.stage !== "submitted" || a.events.at(-1)?.stage !== a.stage)
      problem("Invalid application history");
    for (let i = 1; i < a.events.length; i++) {
      const before = a.events[i - 1];
      const after = a.events[i];
      if (!(
        nextStages[before.stage].includes(after.stage) ||
        (after.stage === "withdrawn" && !["hired", "rejected", "withdrawn"].includes(before.stage))
      ))
        problem("Invalid stage transition");
      if (after.at < before.at) problem("Invalid event order");
    }
  }
  for (const list of [s.saved, s.drafts]) {
    const pairs = new Set<string>();
    for (const item of list) {
      const key = `${item.candidateId}:${item.jobId}`;
      if (!candidates.has(item.candidateId) || !jobs.has(item.jobId) || pairs.has(key))
        problem("Invalid candidate/job reference");
      pairs.add(key);
    }
  }
}
export const reasonCategories = [
  "autonomy",
  "recency",
  "ownership",
  "outcome",
  "conditions",
  "other",
] as const;
export type ReasonCategory = (typeof reasonCategories)[number];
export const reasonCategoryLabels: Record<ReasonCategory, string> = {
  autonomy: "Samodzielność",
  recency: "Aktualność doświadczenia",
  ownership: "Zakres odpowiedzialności",
  outcome: "Rezultat",
  conditions: "Warunki pracy",
  other: "Inne",
};
export const candidateStageResponses = ["pending", "accepted", "declined", "reschedule"] as const;
export type CandidateStageResponse = (typeof candidateStageResponses)[number];
export const candidateStageResponseLabels: Record<CandidateStageResponse, string> = {
  pending: "Oczekuje na odpowiedź kandydata",
  accepted: "Zaakceptowano termin",
  declined: "Rezygnacja kandydata",
  reschedule: "Prośba o zmianę terminu",
};
const abDecisionMetaSchema = z.object({
  reasons: z.array(z.enum(reasonCategories)).min(1).max(6),
  fragment: z.string().trim().max(500),
  recordedAt: z.iso.datetime(),
  recruiterId: id,
});
const nextStageScheduledSchema = z.object({
  scheduledAt: z.iso.datetime(),
  plannedFor: shortText,
  kind: shortText,
  candidateResponse: z.enum(candidateStageResponses),
  respondedAt: z.iso.datetime().optional(),
});
const startedApplicationSchema = z.object({
  candidateId: id,
  jobId: id,
  companyId: id,
  startedAt: z.iso.datetime(),
});
const abExperimentSchema = z.object({
  variantOverrides: z.record(id, z.enum(["A", "B"])).default({}),
  startedApplications: z.array(startedApplicationSchema).max(4000).default([]),
  applicationPassports: z.record(id, passportSchema).default({}),
  decisionMeta: z.record(id, abDecisionMetaSchema).default({}),
  nextStagesScheduled: z.record(id, nextStageScheduledSchema).default({}),
});
export type AbExperiment = z.infer<typeof abExperimentSchema>;

const passportStateSchema = {
  passports: z.record(id, passportSchema),
  passportDecisions: z.array(passportRecordSchema).max(2000),
  abExperiment: abExperimentSchema.optional(),
};
export const stateSchemaV1 = z
  .object({
    version: z.literal(1),
    ...stateContentSchema.shape,
    passports: passportStateSchema.passports.optional(),
    passportDecisions: passportStateSchema.passportDecisions.optional(),
    abExperiment: passportStateSchema.abExperiment,
  })
  .superRefine(validateState);
export const stateSchema = z
  .object({
    version: z.literal(2),
    ...stateContentSchema.shape,
    ...passportStateSchema,
  })
  .superRefine(validateState);
export type State = z.infer<typeof stateSchema>;
export type Person = State["people"][number];
export type Application = State["applications"][number];

export function defaultCompanyVariant(companyId: string): "A" | "B" {
  if (companyId === "10000000-0000-4000-8000-000000000001") return "B";
  if (companyId === "10000000-0000-4000-8000-000000000002") return "A";
  let hash = 2166136261;
  for (let index = 0; index < companyId.length; index++) {
    hash ^= companyId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2 === 0 ? "A" : "B";
}
export function companyVariant(state: State, companyId: string): "A" | "B" {
  return state.abExperiment?.variantOverrides[companyId] ?? defaultCompanyVariant(companyId);
}
export function companyFirstPublicationAt(state: State, companyId: string): string | null {
  const dates = state.jobs
    .filter((job) => job.companyId === companyId && job.publicationStatus === "published")
    .map((job) => job.publishedAt)
    .sort();
  return dates[0] ?? null;
}
function ensureAb(state: State): AbExperiment {
  state.abExperiment ??= {
    variantOverrides: {},
    startedApplications: [],
    applicationPassports: {},
    decisionMeta: {},
    nextStagesScheduled: {},
  };
  return state.abExperiment;
}
export function roleShortlistSummary(state: State, jobId: string) {
  const apps = state.applications.filter((item) => item.jobId === jobId);
  const invited = apps.filter((item) =>
    item.events.some((event) => event.stage === "interview_invited"),
  ).length;
  const continued = apps.filter((item) =>
    item.events.some((event) => event.stage === "continued"),
  ).length;
  const ratio = invited > 0 ? continued / invited : 0;
  const met = continued >= 2 && invited > 0 && ratio >= 0.25;
  const sharedPassports = apps.filter(
    (item) => state.abExperiment?.applicationPassports[item.id]?.shared,
  ).length;
  return { applications: apps.length, invited, continued, ratio, met, sharedPassports };
}
export function isCredibleContinuation(state: State, application: Application): boolean {
  const continueEvent = application.events.find((event) => event.stage === "continued");
  const meta = state.abExperiment?.decisionMeta[application.id];
  const next = state.abExperiment?.nextStagesScheduled[application.id];
  if (!continueEvent || !meta?.reasons.length || !next) return false;
  const within14d =
    Date.parse(next.scheduledAt) - Date.parse(continueEvent.at) <= 14 * 24 * 60 * 60 * 1000;
  return within14d && next.candidateResponse === "accepted";
}
export function computeAbMetrics(state: State) {
  const assignedCompanies = state.companies
    .map((company) => ({
      company,
      variant: companyVariant(state, company.id),
      assignedAt: companyFirstPublicationAt(state, company.id),
    }))
    .filter((entry) => entry.assignedAt !== null);

  const byVariant = (variant: "A" | "B") => {
    const companies = assignedCompanies.filter((entry) => entry.variant === variant);
    const companyIds = new Set(companies.map((entry) => entry.company.id));
    const jobs = state.jobs.filter(
      (job) => companyIds.has(job.companyId) && job.publicationStatus === "published",
    );
    const firmsWithShortlist = companies.filter(({ company }) =>
      jobs
        .filter((job) => job.companyId === company.id)
        .some((job) => roleShortlistSummary(state, job.id).met),
    ).length;
    const apps = state.applications.filter((app) => companyIds.has(app.companyId));
    const drafts = state.drafts.filter((draft) => {
      const job = state.jobs.find((item) => item.id === draft.jobId);
      return job ? companyIds.has(job.companyId) : false;
    });
    const explicitStarts = (state.abExperiment?.startedApplications ?? []).filter((item) =>
      companyIds.has(item.companyId),
    );
    const startedPairs = new Set([
      ...apps.map((app) => `${app.candidateId}:${app.jobId}`),
      ...drafts.map((draft) => `${draft.candidateId}:${draft.jobId}`),
      ...explicitStarts.map((item) => `${item.candidateId}:${item.jobId}`),
    ]);
    const continuedApps = apps.filter((app) =>
      app.events.some((event) => event.stage === "continued"),
    );
    const credibleCount = continuedApps.filter((app) => isCredibleContinuation(state, app)).length;
    return {
      assignedFirms: companies.length,
      firmsWithShortlist,
      submittedApps: apps.length,
      startedApps: startedPairs.size,
      continuedCount: continuedApps.length,
      credibleCount,
      jobsCount: jobs.length,
    };
  };

  const bCompanyIds = new Set(
    assignedCompanies.filter((entry) => entry.variant === "B").map((entry) => entry.company.id),
  );
  const aCompanyIds = new Set(
    assignedCompanies.filter((entry) => entry.variant === "A").map((entry) => entry.company.id),
  );
  const bApps = state.applications.filter((app) => bCompanyIds.has(app.companyId));
  const bPassports = bApps.map((app) => state.abExperiment?.applicationPassports[app.id]);
  const sharedPassports = bPassports.filter((item) => item?.shared).length;
  const bJobs = state.jobs.filter(
    (job) => bCompanyIds.has(job.companyId) && job.publicationStatus === "published",
  );
  const bJobsWith2Passports = bJobs.filter(
    (job) => roleShortlistSummary(state, job.id).sharedPassports >= 2,
  ).length;

  let aiAccepted = 0;
  let aiEdited = 0;
  let aiRejected = 0;
  for (const passport of bPassports) {
    if (!passport) continue;
    for (const choice of Object.values(passport.storyChoices)) {
      if (!choice) continue;
      if (choice.status === "rejected") aiRejected++;
      else if (choice.title.endsWith("?")) aiAccepted++;
      else aiEdited++;
    }
  }
  const bCandidates = new Set(bApps.map((app) => app.candidateId));
  const aApps = state.applications.filter((app) => aCompanyIds.has(app.companyId));
  const spilloverAppsInA = aApps.filter((app) => bCandidates.has(app.candidateId)).length;

  return {
    assignedCompanies,
    A: byVariant("A"),
    B: byVariant("B"),
    diagnosticsB: {
      sharedPassports,
      totalAppsB: bApps.length,
      bJobsWith2Passports,
      totalJobsB: bJobs.length,
      aiAccepted,
      aiEdited,
      aiRejected,
      spilloverAppsInA,
      totalAppsA: aApps.length,
    },
  };
}

export function migrateV1State(value: unknown): State {
  const legacy = stateSchemaV1.parse(value);
  return stateSchema.parse({
    ...legacy,
    version: 2,
    passports: legacy.passports ?? {},
    passportDecisions: legacy.passportDecisions ?? [],
  });
}
export type Action =
  | { type: "passport_save"; caseId: string; value: Passport }
  | { type: "passport_decision"; value: PassportDecision }
  | { type: "app_passport_save"; applicationId: string; value: Passport }
  | { type: "ab_set_variant"; companyId: string; variant: "A" | "B" }
  | { type: "ab_load_demo" }
  | {
      type: "ab_stage_reason";
      applicationId: string;
      stage?: Stage;
      note?: string;
      reasons: ReasonCategory[];
      fragment: string;
    }
  | {
      type: "ab_schedule_next_stage";
      applicationId: string;
      plannedFor: string;
      kind: string;
    }
  | {
      type: "ab_respond_next_stage";
      applicationId: string;
      response: Exclude<CandidateStageResponse, "pending">;
    }
  | { type: "select_person"; id: string | null }
  | { type: "profile"; value: z.infer<typeof profileSchema> }
  | { type: "toggle_saved"; jobId: string }
  | { type: "draft"; jobId: string; notes: string; generated: string; answer: string }
  | {
      type: "submit";
      jobId: string;
      notes: string;
      generated: string;
      answer: string;
      consent: boolean;
    }
  | { type: "stage"; applicationId: string; stage: Stage; note: string }
  | { type: "withdraw"; applicationId: string }
  | { type: "publish"; job: z.infer<typeof jobSchema> }
  | { type: "company"; name: string; description: string };

export function initialState(): State {
  const state = stateSchema.parse({
    version: 2,
    activePersonId: null,
    ...marketplace,
    people,
    applications: [],
    saved: [],
    drafts: [],
    passports: {},
    passportDecisions: [],
  });
  const bob = state.people.find((x) => x.id === "candidate-marek")!;
  const job = state.jobs[0];
  state.applications.push({
    id: "application-example",
    candidateId: bob.id,
    jobId: job.id,
    companyId: job.companyId,
    jobTitle: job.title,
    candidateName: bob.name,
    cv: bob.cv,
    answer:
      "Pracowałem nad automatyzacją obsługi zgłoszeń. Poprowadziłem badania z użytkownikami i wdrożenie, które skróciło czas odpowiedzi o 25%. Chętnie opowiem o decyzjach i ograniczeniach tego projektu.",
    sourceNotes: "",
    generatedAnswer: "",
    score: bob.exampleScore,
    summary: bob.exampleSummary,
    stage: "submitted",
    events: [{ stage: "submitted", at: "2026-11-02T09:00:00.000Z", note: "" }],
  });
  return stateSchema.parse(state);
}
export function publishedJobs(state: State): JobWithCompany[] {
  return state.jobs
    .filter((x) => x.publicationStatus === "published")
    .map((job) => ({ ...job, company: state.companies.find((x) => x.id === job.companyId)! }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
export function currentPerson(state: State) {
  return state.people.find((x) => x.id === state.activePersonId);
}
export function transition(
  state: State,
  action: Action,
  now = new Date().toISOString(),
  newId: string = crypto.randomUUID(),
): State {
  const s = structuredClone(state);
  const person = currentPerson(s);
  const fail = (message: string): never => {
    throw new Error(message);
  };
  const candidate = () => {
    if (person?.role !== "candidate") return fail("Wybierz profil kandydata.");
    return person;
  };
  const employer = () => {
    if (person?.role !== "employer") return fail("Wybierz profil pracodawcy.");
    return person;
  };
  if (action.type === "passport_save") {
    candidate();
    if (!passportCases.some((item) => item.id === action.caseId)) fail("Nie znaleziono przykładu.");
    const value = passportSchema.parse(action.value);
    if (value.shared && (!value.contribution || !value.outcome))
      fail("Przed udostępnieniem opisz własny wkład i rezultat.");
    s.passports[action.caseId] = value;
  } else if (action.type === "passport_decision") {
    employer();
    const value = decisionSchema.parse(action.value);
    if (
      value.variant === "passport" &&
      passportCases.some(
        (item) => item.path === value.path && !(s.passports[item.id] ?? item.initial).shared,
      )
    )
      fail("Do porównania potrzebne są dwa udostępnione Paszporty.");
    s.passportDecisions.push({ ...value, id: newId });
  } else if (action.type === "app_passport_save") {
    const p = candidate();
    const application = s.applications.find((item) => item.id === action.applicationId);
    if (!application || application.candidateId !== p.id)
      return fail("Nie znaleziono Twojej aplikacji.");
    if (companyVariant(s, application.companyId) !== "B")
      return fail("Paszport jest dostępny tylko dla ofert w wariancie B.");
    const value = passportSchema.parse(action.value);
    if (value.shared && (!value.contribution || !value.outcome))
      return fail("Przed udostępnieniem opisz własny wkład i rezultat.");
    ensureAb(s).applicationPassports[application.id] = value;
  } else if (action.type === "ab_set_variant") {
    if (person?.role !== "operator") return fail("Wybierz profil prowadzącego.");
    if (!s.companies.some((company) => company.id === action.companyId))
      return fail("Nie znaleziono firmy.");
    ensureAb(s).variantOverrides[action.companyId] = action.variant;
  } else if (action.type === "ab_load_demo") {
    return buildAbDemoState(s.activePersonId);
  } else if (action.type === "ab_stage_reason") {
    const p = employer();
    const application = s.applications.find((item) => item.id === action.applicationId);
    if (!application || application.companyId !== p.companyId)
      return fail("Nie znaleziono aplikacji.");
    if (!action.reasons.length) return fail("Wybierz co najmniej jedną kategorię powodu decyzji.");
    if (action.stage) {
      if (!nextStages[application.stage].includes(action.stage))
        return fail("Ta zmiana etapu nie jest dostępna.");
      application.stage = action.stage;
      application.events.push({
        stage: action.stage,
        at: now,
        note: action.note ?? "",
      });
    }
    ensureAb(s).decisionMeta[application.id] = abDecisionMetaSchema.parse({
      reasons: action.reasons,
      fragment: action.fragment,
      recordedAt: now,
      recruiterId: p.id,
    });
  } else if (action.type === "ab_schedule_next_stage") {
    const p = employer();
    const application = s.applications.find((item) => item.id === action.applicationId);
    if (!application || application.companyId !== p.companyId)
      return fail("Nie znaleziono aplikacji.");
    if (!application.events.some((event) => event.stage === "continued"))
      return fail("Najpierw zapisz decyzję o przejściu do kolejnego etapu.");
    ensureAb(s).nextStagesScheduled[application.id] = nextStageScheduledSchema.parse({
      scheduledAt: now,
      plannedFor: action.plannedFor,
      kind: action.kind,
      candidateResponse: "pending",
    });
  } else if (action.type === "ab_respond_next_stage") {
    const p = candidate();
    const application = s.applications.find((item) => item.id === action.applicationId);
    if (!application || application.candidateId !== p.id) return fail("Nie znaleziono aplikacji.");
    const next = ensureAb(s).nextStagesScheduled[application.id];
    if (!next) return fail("Kolejny etap nie został jeszcze umówiony.");
    next.candidateResponse = action.response;
    next.respondedAt = now;
  } else if (action.type === "select_person") {
    if (action.id !== null && !s.people.some((x) => x.id === action.id))
      fail("Nie znaleziono osoby.");
    s.activePersonId = action.id;
  } else if (action.type === "profile")
    Object.assign(candidate(), profileSchema.parse(action.value));
  else if (action.type === "toggle_saved") {
    const p = candidate();
    if (!s.jobs.some((x) => x.id === action.jobId)) fail("Nie znaleziono oferty.");
    const index = s.saved.findIndex((x) => x.candidateId === p.id && x.jobId === action.jobId);
    if (index >= 0) s.saved.splice(index, 1);
    else s.saved.push({ candidateId: p.id, jobId: action.jobId });
  } else if (action.type === "draft") {
    const p = candidate();
    const draft = draftSchema.parse({ candidateId: p.id, ...action });
    s.drafts = s.drafts.filter((x) => !(x.candidateId === p.id && x.jobId === action.jobId));
    s.drafts.push(draft);
  } else if (action.type === "submit") {
    const p = candidate();
    const job = s.jobs.find((x) => x.id === action.jobId && x.publicationStatus === "published");
    if (!job) return fail("Oferta nie jest dostępna.");
    if (!action.consent) fail("Zatwierdź treść i zgodę na przesłanie aplikacji.");
    if (s.applications.some((x) => x.candidateId === p.id && x.jobId === job.id))
      fail("Aplikacja na tę ofertę została już wysłana.");
    s.applications.push(
      applicationSchema.parse({
        id: newId,
        candidateId: p.id,
        jobId: job.id,
        companyId: job.companyId,
        jobTitle: job.title,
        candidateName: p.name,
        cv: p.cv,
        answer: action.answer,
        sourceNotes: action.notes,
        generatedAnswer: action.generated,
        score: p.exampleScore,
        summary: p.exampleSummary,
        stage: "submitted",
        events: [{ stage: "submitted", at: now, note: "" }],
      }),
    );
    s.drafts = s.drafts.filter((x) => !(x.candidateId === p.id && x.jobId === job.id));
  } else if (action.type === "stage" || action.type === "withdraw") {
    const application = s.applications.find((x) => x.id === action.applicationId);
    if (!application) return fail("Nie znaleziono aplikacji.");
    const stage = action.type === "withdraw" ? "withdrawn" : action.stage;
    if (action.type === "withdraw") {
      const p = candidate();
      if (
        application.candidateId !== p.id ||
        ["hired", "rejected", "withdrawn"].includes(application.stage)
      )
        fail("Nie można wycofać tej aplikacji.");
    } else {
      const p = employer();
      if (application.companyId !== p.companyId || !nextStages[application.stage].includes(stage))
        fail("Ta zmiana etapu nie jest dostępna.");
    }
    application.stage = stage;
    application.events.push({ stage, at: now, note: action.type === "stage" ? action.note : "" });
  } else if (action.type === "publish") {
    const p = employer();
    const job = jobSchema.parse(action.job);
    if (job.companyId !== p.companyId) fail("Wybierz ofertę własnej firmy.");
    const index = s.jobs.findIndex((x) => x.id === job.id);
    if (index >= 0) {
      if (s.jobs[index].companyId !== p.companyId) fail("Nie można zmienić tej oferty.");
      s.jobs[index] = job;
    } else s.jobs.unshift(job);
  } else if (action.type === "company") {
    const p = employer();
    Object.assign(
      s.companies.find((x) => x.id === p.companyId)!,
      { name: shortText.parse(action.name), description: text.parse(action.description) },
    );
  }
  return stateSchema.parse(s);
}

export function buildAbDemoState(activePersonId: string | null = "operator"): State {
  const s = initialState();
  s.activePersonId = s.people.some((person) => person.id === activePersonId)
    ? activePersonId
    : "operator";
  if (!s.people.some((person) => person.id === "candidate-celina")) {
    s.people.push({
      id: "candidate-celina",
      role: "candidate",
      name: "Celina Wójcik",
      headline: "Specjalistka operacji AI · procesy B2B",
      bio: "Wspieram zespoły obsługi we wdrażaniu narzędzi AI i porządkowaniu bazy wiedzy.",
      location: "Wrocław",
      cv: "Celina Wójcik — AI Operations\n2023–2026: praca z asystentem AI w zespole obsługi klientów B2B, przygotowanie instrukcji i kontrola jakości odpowiedzi.\nUmiejętności: operacje, baza wiedzy, analiza zgłoszeń.",
      exampleScore: 78,
      exampleSummary:
        "Praktyczne doświadczenie z narzędziami AI w obsłudze klienta; warto ustalić samodzielność decyzji produktowych.",
    });
  }
  const anna = s.people.find((person) => person.id === "candidate-anna")!;
  const marek = s.people.find((person) => person.id === "candidate-marek")!;
  const celina = s.people.find((person) => person.id === "candidate-celina")!;
  const brightPm = s.jobs.find((job) => job.slug === "ai-product-manager")!;
  const brightOps = s.jobs.find((job) => job.slug === "ai-operations-specialist")!;
  const northGrowth = s.jobs.find((job) => job.slug === "growth-lead-ai-products")!;
  const plainDesign = s.jobs.find((job) => job.slug === "senior-product-designer-ai")!;

  // Publikacje ról mieszczą się w oknie zbierania testu (11.01–15.02.2027) i poprzedzają aplikacje.
  const demoPublishedAt: Record<string, string> = {
    [brightPm.id]: "2027-01-11T08:00:00.000Z",
    [northGrowth.id]: "2027-01-12T08:00:00.000Z",
    [plainDesign.id]: "2027-01-13T08:00:00.000Z",
    [brightOps.id]: "2027-01-15T08:00:00.000Z",
  };
  for (const job of s.jobs) {
    job.publishedAt = demoPublishedAt[job.id] ?? "2027-01-18T08:00:00.000Z";
  }

  s.applications = [
    {
      id: "app-b-anna",
      candidateId: anna.id,
      jobId: brightPm.id,
      companyId: brightPm.companyId,
      jobTitle: brightPm.title,
      candidateName: anna.name,
      cv: anna.cv,
      answer:
        "Prowadziłam discovery i wdrożenie asystenta dla zespołu operacyjnego. Po 6 tygodniach czas obsługi spadł o 30% przy zachowaniu jakości odpowiedzi.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 84,
      summary: anna.exampleSummary,
      stage: "continued",
      events: [
        { stage: "submitted", at: "2027-01-12T09:15:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-13T10:00:00.000Z",
          note: "Paszport pokazuje własny eksperyment i pomiar przed/po.",
        },
        {
          stage: "interview_invited",
          at: "2027-01-13T10:20:00.000Z",
          note: "Zaproszenie na 1. rozmowę.",
        },
        {
          stage: "first_conversation_held",
          at: "2027-01-16T14:00:00.000Z",
          note: "Potwierdzona samodzielna decyzja o zawężeniu zakresu pilotażu.",
        },
        {
          stage: "continued",
          at: "2027-01-17T09:30:00.000Z",
          note: "Przechodzimy do omówienia projektu z zespołem.",
        },
      ],
    },
    {
      id: "application-example",
      candidateId: marek.id,
      jobId: brightPm.id,
      companyId: brightPm.companyId,
      jobTitle: brightPm.title,
      candidateName: marek.name,
      cv: marek.cv,
      answer:
        "Pracowałem nad automatyzacją obsługi zgłoszeń B2B. Poprowadziłem warsztaty z użytkownikami i wdrożenie, które skróciło czas odpowiedzi o 25%.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 79,
      summary: marek.exampleSummary,
      stage: "continued",
      events: [
        { stage: "submitted", at: "2027-01-12T11:40:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-13T11:10:00.000Z",
          note: "Jasno oddzielona własna praca z backlogiem od pracy wdrożeniowców.",
        },
        {
          stage: "interview_invited",
          at: "2027-01-13T11:30:00.000Z",
          note: "Zaproszenie na 1. rozmowę.",
        },
        {
          stage: "first_conversation_held",
          at: "2027-01-17T11:00:00.000Z",
          note: "Dobrze udokumentowane kryteria odbioru u 3 klientów B2B.",
        },
        {
          stage: "continued",
          at: "2027-01-18T08:45:00.000Z",
          note: "Zapraszamy na spotkanie warsztatowe z zespołem.",
        },
      ],
    },
    {
      id: "app-b-celina",
      candidateId: celina.id,
      jobId: brightPm.id,
      companyId: brightPm.companyId,
      jobTitle: brightPm.title,
      candidateName: celina.name,
      cv: celina.cv,
      answer:
        "Współpracowałam przy wdrażaniu asystenta AI dla działu obsługi i zbierałam uwagi od konsultantów pracujących na zmianach.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 78,
      summary: celina.exampleSummary,
      stage: "reviewed",
      events: [
        { stage: "submitted", at: "2027-01-13T08:20:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-14T09:00:00.000Z",
          note: "Zwykła aplikacja bez Paszportu — rola bardziej operacyjna niż produktowa.",
        },
      ],
    },
    {
      id: "app-b-anna-ops",
      candidateId: anna.id,
      jobId: brightOps.id,
      companyId: brightOps.companyId,
      jobTitle: brightOps.title,
      candidateName: anna.name,
      cv: anna.cv,
      answer:
        "Uporządkowałam przepływ wyjątków i ręcznej weryfikacji odpowiedzi AI w 18-osobowym zespole operacyjnym.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 84,
      summary: anna.exampleSummary,
      stage: "submitted",
      events: [{ stage: "submitted", at: "2027-01-18T10:00:00.000Z", note: "" }],
    },
    {
      id: "app-a-anna",
      candidateId: anna.id,
      jobId: northGrowth.id,
      companyId: northGrowth.companyId,
      jobTitle: northGrowth.title,
      candidateName: anna.name,
      cv: anna.cv,
      answer:
        "Prowadziłam eksperymenty produktowe i analizę lejków aktywacji w narzędziach B2B z funkcjami AI.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 84,
      summary: anna.exampleSummary,
      stage: "continued",
      events: [
        { stage: "submitted", at: "2027-01-14T09:30:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-15T10:00:00.000Z",
          note: "Dobre dopasowanie na podstawie opisu.",
        },
        {
          stage: "interview_invited",
          at: "2027-01-15T10:15:00.000Z",
          note: "Zaproszenie na rozmowę.",
        },
        {
          stage: "first_conversation_held",
          at: "2027-01-19T13:00:00.000Z",
          note: "Konkretne doświadczenie z testami aktywacji.",
        },
        { stage: "continued", at: "2027-01-20T09:00:00.000Z", note: "Kontynuujemy proces." },
      ],
    },
    {
      id: "app-a-marek",
      candidateId: marek.id,
      jobId: northGrowth.id,
      companyId: northGrowth.companyId,
      jobTitle: northGrowth.title,
      candidateName: marek.name,
      cv: marek.cv,
      answer:
        "Brałem udział w rozwoju platformy B2B i projektach zwiększających adopcję nowych funkcji wśród klientów.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 81,
      summary: marek.exampleSummary,
      stage: "rejected",
      events: [
        { stage: "submitted", at: "2027-01-14T11:00:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-15T10:20:00.000Z",
          note: "Wysoki Match Score, zapraszamy.",
        },
        {
          stage: "interview_invited",
          at: "2027-01-15T10:30:00.000Z",
          note: "Zaproszenie na rozmowę.",
        },
        {
          stage: "first_conversation_held",
          at: "2027-01-19T15:00:00.000Z",
          note: "Dopiero na rozmowie wyszło, że eksperymenty wzrostowe prowadził osobny zespół marketingu.",
        },
        {
          stage: "rejected",
          at: "2027-01-20T09:30:00.000Z",
          note: "Rozmowa nie potwierdziła samodzielnego prowadzenia wzrostu.",
        },
      ],
    },
    {
      id: "app-a-celina",
      candidateId: celina.id,
      jobId: northGrowth.id,
      companyId: northGrowth.companyId,
      jobTitle: northGrowth.title,
      candidateName: celina.name,
      cv: celina.cv,
      answer:
        "Pracowałam nad poprawą jakości odpowiedzi AI dla klientów i analizowałam najczęstsze pytania użytkowników.",
      sourceNotes: "",
      generatedAnswer: "",
      score: 78,
      summary: celina.exampleSummary,
      stage: "rejected",
      events: [
        { stage: "submitted", at: "2027-01-14T12:10:00.000Z", note: "" },
        {
          stage: "reviewed",
          at: "2027-01-15T11:00:00.000Z",
          note: "Zapraszamy, żeby dopytać o metryki.",
        },
        {
          stage: "interview_invited",
          at: "2027-01-15T11:10:00.000Z",
          note: "Zaproszenie na rozmowę.",
        },
        {
          stage: "first_conversation_held",
          at: "2027-01-20T11:00:00.000Z",
          note: "Praca dotyczyła wyłącznie bieżącej obsługi zgłoszeń, nie eksperymentów wzrostu.",
        },
        {
          stage: "rejected",
          at: "2027-01-21T09:00:00.000Z",
          note: "Inny profil kompetencji niż szukany.",
        },
      ],
    },
  ];

  s.drafts = [
    {
      candidateId: celina.id,
      jobId: plainDesign.id,
      notes: "",
      generated: "",
      answer: "Szkic rozpoczętej i jeszcze niewysłanej aplikacji w wariancie B.",
    },
    {
      candidateId: marek.id,
      jobId: s.jobs.find((job) => job.slug === "staff-ai-engineer")!.id,
      notes: "",
      generated: "",
      answer: "Szkic rozpoczętej i jeszcze niewysłanej aplikacji w wariancie A.",
    },
  ];

  s.abExperiment = {
    variantOverrides: {
      [brightPm.companyId]: "B",
      [northGrowth.companyId]: "A",
      [plainDesign.companyId]: "B",
    },
    startedApplications: [],
    applicationPassports: {
      "app-b-anna": {
        context:
          "Zespół 18 konsultantów ręcznie klasyfikował i odpowiadał na powtarzalne zgłoszenia finansowe z arkuszy i maili.",
        contribution:
          "Przeprowadziłam 12 wywiadów, zawęziłam pilotaż do 3 kategorii spraw, ustaliłam próg pewności modelu i kryteria ręcznej eskalacji. Integrację API pisał dwuosobowy zespół inżynierów.",
        outcome:
          "Średni czas obsługi zgłoszenia spadł z 14 do 9,8 minuty (-30%) w ciągu 6 tygodni pilotażu.",
        evidence:
          "Porównanie logów czasu z 4 tygodni przed i 6 tygodni po wdrożeniu na 640 zgłoszeniach; brak danych o utrzymaniu efektu powyżej kwartału.",
        impact: [4, 2, 4, 3, 4],
        shared: true,
        storyChoices: {
          contribution: {
            status: "confirmed",
            title: "Samodzielne zawężenie zakresu pilotażu i kryteriów eskalacji",
          },
          outcome: { status: "confirmed", title: "Co zmieniło się po wdrożeniu?" },
          evidence: { status: "confirmed", title: "Co pomiar pokazał, a czego nie?" },
          context: { status: "rejected" },
        },
      },
      "application-example": {
        context:
          "Klienci B2B czekali ponad dobę na odpowiedź wsparcia przy wdrożeniach nowych integracji.",
        contribution:
          "Zmapowałem 80 historycznych zgłoszeń, zaprojektowałem szablon diagnozy z AI i ustaliłem z trzema klientami kryteria odbioru. Model wdrażał zespół platformowy.",
        outcome:
          "Mediana pierwszej merytorycznej odpowiedzi skróciła się z 26 do 19,5 godziny (-25%).",
        evidence:
          "Dane z systemu ticketowego z dwóch miesięcy po wdrożeniu; równolegle doszła jedna osoba do zespołu wsparcia.",
        impact: [4, 3, 3, 3, 4],
        shared: true,
        storyChoices: {
          contribution: { status: "confirmed", title: "Jak praca przeszła od planu do działania?" },
          outcome: {
            status: "confirmed",
            title: "Skrócenie czasu odpowiedzi o 25% na danych ticketowych",
          },
          evidence: { status: "confirmed", title: "Co pomiar pokazał, a czego nie?" },
        },
      },
    },
    decisionMeta: {
      "app-b-anna": {
        reasons: ["autonomy", "outcome"],
        fragment: "Samodzielny wybór zakresu pilotażu i pomiar na 640 zgłoszeniach.",
        recordedAt: "2027-01-17T09:30:00.000Z",
        recruiterId: "employer-brightlabs",
      },
      "application-example": {
        reasons: ["ownership", "outcome"],
        fragment: "Jasno nazwane ograniczenie pomiaru (dodatkowa osoba w zespole).",
        recordedAt: "2027-01-18T08:45:00.000Z",
        recruiterId: "employer-brightlabs",
      },
      "app-a-anna": {
        reasons: ["outcome"],
        fragment: "Wynik eksperymentów omówiony podczas rozmowy.",
        recordedAt: "2027-01-20T09:00:00.000Z",
        recruiterId: "employer-northstar",
      },
      "app-a-marek": {
        reasons: ["autonomy"],
        fragment: "Brak samodzielnego prowadzenia eksperymentów wzrostowych.",
        recordedAt: "2027-01-20T09:30:00.000Z",
        recruiterId: "employer-northstar",
      },
      "app-a-celina": {
        reasons: ["ownership"],
        fragment: "Rola operacyjna zamiast właścicielstwa metryki wzrostu.",
        recordedAt: "2027-01-21T09:00:00.000Z",
        recruiterId: "employer-northstar",
      },
    },
    nextStagesScheduled: {
      "app-b-anna": {
        scheduledAt: "2027-01-19T10:00:00.000Z",
        plannedFor: "26 stycznia 2027, 11:00",
        kind: "Omówienie przypadku finansowego z zespołem produktowym",
        candidateResponse: "accepted",
        respondedAt: "2027-01-19T14:20:00.000Z",
      },
      "application-example": {
        scheduledAt: "2027-01-20T12:00:00.000Z",
        plannedFor: "28 stycznia 2027, 10:00",
        kind: "Spotkanie warsztatowe z Product Leadem i inżynierami",
        candidateResponse: "accepted",
        respondedAt: "2027-01-20T16:05:00.000Z",
      },
      "app-a-anna": {
        scheduledAt: "2027-01-22T09:00:00.000Z",
        plannedFor: "29 stycznia 2027, 13:00",
        kind: "Rozmowa z Hiring Managerem o eksperymentach aktywacji",
        candidateResponse: "accepted",
        respondedAt: "2027-01-22T15:10:00.000Z",
      },
    },
  };
  return stateSchema.parse(s);
}
