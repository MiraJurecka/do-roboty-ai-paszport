import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import posthog from "posthog-js";
import { PostHogErrorBoundary, PostHogProvider } from "@posthog/react";
import { App } from "./features/prototype/app";
import { getAnalyticsConsent, isPublicAnalyticsEnvironment } from "./lib/analytics";
import "./app/globals.css";

const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";
const analyticsConsent = getAnalyticsConsent();

function RenderErrorProbe() {
  if (
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).has("posthog-render-error")
  ) {
    throw new Error("PostHog render boundary verification");
  }
  return <App />;
}

if (posthogToken && isPublicAnalyticsEnvironment()) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: "2026-08-30",
    persistence: "memory",
    cookieless_mode: "always",
    opt_out_capturing_by_default: analyticsConsent === "declined",
    person_profiles: "identified_only",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_heatmaps: false,
    enable_heatmaps: false,
    capture_performance: false,
    disable_session_recording: true,
    // Keep browser-based development checks from being dropped as bot traffic.
    opt_out_useragent_filter: import.meta.env.DEV,
    logs: {
      serviceName: "doroboty-ai-case-web",
      environment: import.meta.env.MODE,
    },
  });
  posthog.register({
    public_host: window.location.hostname,
    app_environment: "public",
  });
} else if (import.meta.env.DEV) {
  console.error(
    "VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {posthogToken ? (
      <PostHogProvider client={posthog}>
        <PostHogErrorBoundary
          fallback={
            <div role="alert" className="p-6">
              Coś poszło nie tak. Odśwież stronę, aby spróbować ponownie.
            </div>
          }
        >
          <RenderErrorProbe />
        </PostHogErrorBoundary>
      </PostHogProvider>
    ) : (
      <App />
    )}
  </StrictMode>,
);
