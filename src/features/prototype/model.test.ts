import { describe, expect, it } from "vitest";
import {
  companyVariant,
  computeAbMetrics,
  initialState,
  isCredibleContinuation,
  transition,
  stateSchema,
  type State,
} from "./model";
import { resolveLocalLogoUrl } from "@/features/jobs/company-logos";
const time = "2026-11-03T10:00:00.000Z";
function as(state: State, id: string) {
  return transition(state, { type: "select_person", id });
}
function submitted() {
  const s = as(initialState(), "candidate-anna");
  return transition(
    s,
    {
      type: "submit",
      jobId: s.jobs[0].id,
      notes: "Original notes",
      generated: "Generated copy",
      answer: "Approved application with sufficient context.",
      consent: true,
    },
    time,
    "application-anna",
  );
}
describe("coherent browser scenario", () => {
  it("requires approval and prevents duplicate applications", () => {
    const s = as(initialState(), "candidate-anna");
    const input = {
      type: "submit" as const,
      jobId: s.jobs[0].id,
      notes: "",
      generated: "",
      answer: "Approved application with sufficient context.",
      consent: false,
    };
    expect(() => transition(s, input, time)).toThrow("Zatwierdź");
    expect(() => transition(submitted(), { ...input, consent: true }, time)).toThrow("już wysłana");
    expect(s.applications).toHaveLength(1);
  });
  it("preserves approved sources while profile and notes evolve", () => {
    const s = submitted();
    const app = s.applications.at(-1)!;
    const changed = transition(s, {
      type: "profile",
      value: {
        name: "Updated Name",
        headline: "Updated Headline",
        bio: "Changed",
        location: "Wrocław",
      },
    });
    expect(changed.applications.at(-1)).toEqual(app);
    expect(app.candidateName).toBe("Anna Kowalska");
    expect(app.sourceNotes).toBe("Original notes");
    expect(app.generatedAnswer).toBe("Generated copy");
  });
  it("supports employer review through conversation and continuation without skipping stages", () => {
    let s = as(submitted(), "employer-brightlabs");
    expect(() =>
      transition(
        s,
        { type: "stage", applicationId: "application-anna", stage: "continued", note: "" },
        time,
      ),
    ).toThrow();
    for (const stage of [
      "reviewed",
      "interview_invited",
      "first_conversation_held",
      "continued",
      "hired",
    ] as const)
      s = transition(
        s,
        { type: "stage", applicationId: "application-anna", stage, note: "Employer note" },
        time,
      );
    expect(s.applications.at(-1)?.stage).toBe("hired");
    expect(s.applications.at(-1)?.events).toHaveLength(6);
  });
  it("rejects another employer’s stage writes and another candidate’s withdrawal", () => {
    expect(() =>
      transition(
        as(submitted(), "employer-northstar"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    expect(() =>
      transition(
        as(submitted(), "candidate-marek"),
        { type: "withdraw", applicationId: "application-anna" },
        time,
      ),
    ).toThrow();
  });
  it("makes withdrawal terminal and keeps drafts and saved jobs person-specific", () => {
    let s = submitted();
    s = transition(s, { type: "withdraw", applicationId: "application-anna" }, time);
    expect(() =>
      transition(
        as(s, "employer-brightlabs"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    s = transition(s, {
      type: "draft",
      jobId: s.jobs[1].id,
      notes: "Notes",
      generated: "Output",
      answer: "Edited",
    });
    s = transition(s, { type: "toggle_saved", jobId: s.jobs[1].id });
    expect(s.drafts[0].candidateId).toBe("candidate-anna");
    expect(s.saved[0].candidateId).toBe("candidate-anna");
  });
  it("validates broken references, duplicate submissions and invalid histories on import", () => {
    const s = submitted();
    s.applications.push({ ...s.applications.at(-1)!, id: "another-id" });
    expect(stateSchema.safeParse(s).success).toBe(false);
    const broken = submitted();
    broken.applications.at(-1)!.events.push({ stage: "hired", at: time, note: "" });
    broken.applications.at(-1)!.stage = "hired";
    expect(stateSchema.safeParse(broken).success).toBe(false);
    const unknown = initialState();
    unknown.jobs[0].companyId = "missing";
    expect(stateSchema.safeParse(unknown).success).toBe(false);
  });
  it("accepts only bounded same-origin logo paths", () => {
    const valid = initialState();
    valid.companies[0].logoUrl = "/company-logos/local-logo.png";
    expect(stateSchema.safeParse(valid).success).toBe(true);

    for (const logoUrl of [
      "//attacker.example/logo.png",
      "/\\attacker.example/logo.png",
      "/logos/../private.png",
      "/logos/%2e%2e/private.png",
      "/logos/%5c%5cattacker.example/logo.png",
      "https://attacker.example/logo.png",
    ]) {
      const state = initialState();
      state.companies[0].logoUrl = logoUrl;
      expect(stateSchema.safeParse(state).success).toBe(false);
    }

    expect(
      resolveLocalLogoUrl("/company-logos/local-logo.png", "./", "https://demo.example/#/oferty"),
    ).toBe("https://demo.example/company-logos/local-logo.png");
    expect(
      resolveLocalLogoUrl(
        "/company-logos/local-logo.png",
        "https://cdn.example/",
        "https://demo.example/",
      ),
    ).toBeUndefined();
  });
  it("only publishes own-company jobs and keeps submitted job snapshots unchanged", () => {
    const state = as(submitted(), "employer-brightlabs");
    const updated = { ...state.jobs[0], title: "Updated public role" };
    const result = transition(state, { type: "publish", job: updated });
    expect(result.jobs[0].title).toBe("Updated public role");
    expect(result.applications.at(-1)?.jobTitle).toBe("AI Product Manager");
    expect(() =>
      transition(as(state, "employer-northstar"), { type: "publish", job: updated }),
    ).toThrow();
    expect(() =>
      transition(state, { type: "publish", job: { ...updated, salaryMin: 500, salaryMax: 1 } }),
    ).toThrow();
  });
  it("isolates per-application Passports to variant B and tracks credible continuations", () => {
    let s = as(submitted(), "candidate-anna");
    const bApp = s.applications.find((item) => item.id === "application-anna")!;
    expect(companyVariant(s, bApp.companyId)).toBe("B");
    s = transition(s, {
      type: "app_passport_save",
      applicationId: bApp.id,
      value: {
        context: "Kontekst",
        contribution: "Własne działanie",
        outcome: "Rezultat -30%",
        evidence: "Porównanie logów",
        impact: [4, 2, 4, 3, 4],
        shared: true,
        storyChoices: {},
      },
    });
    const northstarJob = s.jobs.find((job) => companyVariant(s, job.companyId) === "A")!;
    s = transition(
      s,
      {
        type: "submit",
        jobId: northstarJob.id,
        notes: "",
        generated: "",
        answer: "Zwykła odpowiedź do firmy kontrolnej w wariancie A.",
        consent: true,
      },
      time,
      "application-anna-a",
    );
    expect(() =>
      transition(s, {
        type: "app_passport_save",
        applicationId: "application-anna-a",
        value: s.abExperiment!.applicationPassports[bApp.id],
      }),
    ).toThrow("wariancie B");

    s = as(s, "employer-brightlabs");
    for (const stage of ["reviewed", "interview_invited", "first_conversation_held"] as const) {
      s = transition(s, { type: "stage", applicationId: bApp.id, stage, note: "" }, time);
    }
    s = transition(
      s,
      {
        type: "ab_stage_reason",
        applicationId: bApp.id,
        stage: "continued",
        note: "Idziemy dalej",
        reasons: ["autonomy", "outcome"],
        fragment: "Samodzielny zakres",
      },
      "2026-11-05T10:00:00.000Z",
    );
    expect(
      isCredibleContinuation(
        s,
        s.applications.find((x) => x.id === bApp.id)!,
      ),
    ).toBe(false);

    s = transition(
      s,
      {
        type: "ab_schedule_next_stage",
        applicationId: bApp.id,
        kind: "Spotkanie z zespołem",
        plannedFor: "12.11.2026",
      },
      "2026-11-10T10:00:00.000Z",
    );
    expect(
      isCredibleContinuation(
        s,
        s.applications.find((x) => x.id === bApp.id)!,
      ),
    ).toBe(false);

    s = as(s, "candidate-anna");
    s = transition(
      s,
      { type: "ab_respond_next_stage", applicationId: bApp.id, response: "accepted" },
      "2026-11-11T10:00:00.000Z",
    );
    expect(
      isCredibleContinuation(
        s,
        s.applications.find((x) => x.id === bApp.id)!,
      ),
    ).toBe(true);

    // Over 14 days from continued -> not credible
    s.abExperiment!.nextStagesScheduled[bApp.id].scheduledAt = "2026-11-25T10:00:00.000Z";
    expect(
      isCredibleContinuation(
        s,
        s.applications.find((x) => x.id === bApp.id)!,
      ),
    ).toBe(false);

    const demo = transition(initialState(), { type: "ab_load_demo" });
    const metrics = computeAbMetrics(demo);
    expect(metrics.B.firmsWithShortlist).toBe(1);
    expect(metrics.A.firmsWithShortlist).toBe(0);
    expect(metrics.B.credibleCount).toBe(2);
    expect(metrics.diagnosticsB.sharedPassports).toBe(2);
    for (const app of demo.applications) {
      const job = demo.jobs.find((item) => item.id === app.jobId)!;
      expect(job.publishedAt >= "2027-01-11" && job.publishedAt < "2027-02-16").toBe(true);
      expect(app.events[0].at > job.publishedAt).toBe(true);
    }
  });
});
