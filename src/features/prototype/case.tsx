import { usePostHog } from "@posthog/react";
import { PageTitle } from "./shell";
import { logPrototypeWorkflow } from "@/lib/posthog-logger";

export function CasePage() {
  const posthog = usePostHog();
  return (
    <>
      <PageTitle>Materiały case study</PageTitle>
      <section className="prototype-panel prototype-form">
        <h2>Etap początkowy</h2>
        <p>
          Zespół chce zwiększyć liczbę ukończonych aplikacji. Sprawdź, gdzie użytkownicy rezygnują i
          co dzieje się po wysłaniu zgłoszenia.
        </p>
        <p>
          Dane historyczne są osobnym materiałem dydaktycznym. Twoje działania w prototypie nie
          zmieniają tych wyników.
        </p>
        <a
          className="text-[var(--gui-link)] underline"
          href={`${import.meta.env.BASE_URL}case/baseline.csv`}
          download
          onClick={() => {
            posthog?.capture("case_baseline_downloaded");
            logPrototypeWorkflow("case baseline downloaded", {
              event: "case_baseline_downloaded",
            });
          }}
        >
          Pobierz dane etapu początkowego
        </a>
      </section>
    </>
  );
}
