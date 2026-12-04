const CONSENT_KEY = "doroboty:analytics-consent";

export type AnalyticsConsent = "accepted" | "declined";

export function isPublicAnalyticsEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
}

export function getAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "accepted" || value === "declined" ? value : null;
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Keep the SDK in its opt-out default when browser storage is unavailable.
  }
}
