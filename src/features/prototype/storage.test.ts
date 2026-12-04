import { describe, expect, it } from "vitest";
import { initialState } from "./model";
import {
  MAX_IMPORT_BYTES,
  parseState,
  readState,
  saveState,
  serializeState,
  STORAGE_KEY,
} from "./storage";
import { passportCases } from "./passport-data";
import { stateSchemaV1, type State } from "./model";
function memory(raw: string | null = null) {
  const values = new Map(raw === null ? [] : [[STORAGE_KEY, raw]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
function legacyV1(state: State, includePassportFields: boolean) {
  const legacy: Record<string, unknown> = JSON.parse(JSON.stringify(state));
  legacy.version = 1;
  if (!includePassportFields) {
    delete legacy.passports;
    delete legacy.passportDecisions;
  }
  return legacy;
}
describe("browser persistence and recovery", () => {
  it("round-trips a complete valid scenario", () => {
    const storage = memory();
    const s = initialState();
    saveState(storage, s);
    expect(readState(storage).state).toEqual(s);
    expect(parseState(serializeState(s))).toEqual(s);
  });
  it("protects incompatible/corrupt original saves", () => {
    for (const raw of ["{", JSON.stringify({ ...initialState(), version: 3 })]) {
      const storage = memory(raw);
      const loaded = readState(storage);
      expect(loaded.blocked).toBe(true);
      expect(loaded.original).toBe(raw);
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });
  it("migrates older v1 saves and preserves v1 Passport data", () => {
    const old = legacyV1(initialState(), false);
    const migratedOld = parseState(JSON.stringify(old));
    expect(migratedOld.version).toBe(2);
    expect(migratedOld.passports).toEqual({});
    expect(migratedOld.passportDecisions).toEqual([]);

    const currentV1 = legacyV1(initialState(), true);
    currentV1.passports = { "candidate-anna": passportCases[0].initial };
    currentV1.passportDecisions = [
      {
        id: "decision-one",
        path: "build",
        variant: "passport",
        choice: "passport-1",
        reason: "Dane potwierdziły umiejętności.",
        gap: "",
        seconds: 42,
        ease: 5,
        satisfaction: 4,
      },
    ];
    const migratedCurrent = parseState(JSON.stringify(currentV1));
    expect(migratedCurrent.version).toBe(2);
    expect(migratedCurrent.passports["candidate-anna"]).toEqual(passportCases[0].initial);
    expect(migratedCurrent.passportDecisions).toEqual(currentV1.passportDecisions);
  });
  it("marks v1 storage for migration without changing its original bytes", () => {
    const raw = JSON.stringify(legacyV1(initialState(), true));
    const storage = memory(raw);
    const loaded = readState(storage);
    expect(loaded.migrationRequired).toBe(true);
    expect(loaded.state.version).toBe(2);
    expect(storage.getItem(STORAGE_KEY)).toBe(raw);
  });
  it("makes a v2 save unreadable to the v1 rollback schema", () => {
    expect(stateSchemaV1.safeParse(initialState()).success).toBe(false);
  });
  it("does not fail startup when storage access is denied", () => {
    expect(readState(null).state.jobs.length).toBeGreaterThan(0);
    expect(
      readState({
        getItem() {
          throw new Error("Denied");
        },
        setItem() {},
      }).blocked,
    ).toBe(true);
  });
  it("reports quota/write failure without altering the original", () => {
    const old = "old";
    const storage = {
      getItem: () => old,
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => saveState(storage, initialState())).toThrow("Wyeksportuj");
    expect(storage.getItem()).toBe(old);
  });
  it("rejects invalid references and oversized files", () => {
    const s = initialState();
    s.saved = [{ candidateId: "missing", jobId: s.jobs[0].id }];
    expect(() => parseState(JSON.stringify(s))).toThrow("Dotychczasowy stan");
    expect(() => parseState(" ".repeat(MAX_IMPORT_BYTES + 1))).toThrow("za duży");
  });
  it("accepts legacy appearance preferences without changing scenario data", () => {
    const state = initialState();
    for (const theme of ["dark", "system", "light"]) {
      expect(parseState(JSON.stringify({ ...state, theme }))).toEqual(state);
    }
  });
});
