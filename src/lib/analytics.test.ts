import { afterEach, describe, expect, it, vi } from "vitest";
import { getAnalyticsConsent, isPublicAnalyticsEnvironment, setAnalyticsConsent } from "./analytics";

const store = new Map<string, string>();

vi.stubGlobal("window", {
  location: { hostname: "do-roboty-ai-paszport.vercel.app" },
  localStorage: {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  },
});

afterEach(() => {
  store.clear();
});

describe("analytics consent", () => {
  it("only enables public-domain analytics", () => {
    expect(isPublicAnalyticsEnvironment()).toBe(true);
  });
  it("starts with no choice", () => {
    expect(getAnalyticsConsent()).toBeNull();
  });

  it("persists acceptance and withdrawal", () => {
    setAnalyticsConsent("accepted");
    expect(getAnalyticsConsent()).toBe("accepted");

    setAnalyticsConsent("declined");
    expect(getAnalyticsConsent()).toBe("declined");
  });

  it("treats an unknown stored value as no choice", () => {
    store.set("doroboty:analytics-consent", "unknown");
    expect(getAnalyticsConsent()).toBeNull();
  });
});
