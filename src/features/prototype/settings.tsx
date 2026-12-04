import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { usePrototype } from "./store";
import { serializeState, MAX_IMPORT_BYTES } from "./storage";
import { PageTitle } from "./shell";
import posthog from "posthog-js";
import { getAnalyticsConsent, setAnalyticsConsent, isPublicAnalyticsEnvironment } from "@/lib/analytics";

export function downloadText(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function SettingsPage() {
  const { exportState, reset, importState, original } = usePrototype();
  const [pending, setPending] = useState<"reset" | "import" | null>(null);
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setError("");
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError("Plik jest za duży (maksymalnie 2 MB).");
      return;
    }
    try {
      setRaw(await file.text());
      setPending("import");
    } catch {
      setError("Nie udało się odczytać pliku.");
    }
  }
  async function confirm() {
    setMessage("");
    if (pending === "reset") {
      if (await reset()) setMessage("Przywrócono scenariusz początkowy.");
    } else if (await importState(raw)) {
      setMessage("Dane zostały zaimportowane.");
    }
    setPending(null);
  }
  return (
    <>
      <PageTitle>Ustawienia prototypu</PageTitle>
      <section className="prototype-panel prototype-form">
        <h2>Dane scenariusza</h2>
        <p>
          Zmiany są zapisane tylko w tej przeglądarce. Wysłanie linku innej osobie nie przenosi
          Twoich danych. Eksport pozwala przekazać scenariusz lub zachować kopię przed resetem.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() => downloadText("doroboty-scenariusz.json", serializeState(exportState))}
          >
            Eksportuj dane
          </Button>
          <Button variant="outline" render={<label />}>
            Importuj dane
            <input
              className="sr-only"
              type="file"
              accept="application/json,.json"
              aria-label="Importuj plik scenariusza"
              onChange={readFile}
            />
          </Button>
          {original !== null && (
            <Button
              variant="outline"
              onClick={() =>
                downloadText("doroboty-zapis-do-odzyskania.txt", original, "text/plain")
              }
            >
              Pobierz poprzedni zapis
            </Button>
          )}
        </div>
        <Button variant="destructive" onClick={() => setPending("reset")}>
          Resetuj scenariusz
        </Button>
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </section>
      <section className="prototype-panel prototype-form mt-6">
        <h2>O prototypie</h2>
        <p>
          Wybór osoby zastępuje logowanie. Propozycje AI, Match Score i podsumowania odtwarzają
          przygotowany scenariusz; nie oceniają kompetencji. Używaj przykładowych danych i CV.
        </p>
      </section>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(v) => {
          if (!v) setPending(null);
        }}
        title={pending === "reset" ? "Zresetować scenariusz?" : "Zastąpić dane scenariusza?"}
        description="Ta operacja zastąpi lokalne zmiany. Możesz najpierw wyeksportować dane."
        label={pending === "reset" ? "Resetuj" : "Importuj"}
        pending={false}
        onConfirm={confirm}
      />
    </>
  );
}
export function PrivacyPage() {
  const [consent, setConsent] = useState(getAnalyticsConsent());
  const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

  function updateConsent(next: "accepted" | "declined") {
    setAnalyticsConsent(next);
    setConsent(next);
    if (!posthogToken) return;
    if (next === "accepted") posthog.opt_in_capturing();
    else posthog.opt_out_capturing();
  }

  return (
    <section className="prototype-section max-w-4xl">
      <h1>Prywatność prototypu</h1>
      <div className="mt-6 space-y-5">
        <p>
          Ta wersja służy do ćwiczeń i testów interfejsu. Nie wpisuj prawdziwych danych osobowych
          ani poufnych informacji.
        </p>
        <p>
          Profile, aplikacje i ustawienia pozostają w pamięci tej przeglądarki. Plik eksportu zawiera
          cały lokalny scenariusz, w tym notatki.
        </p>
        {posthogToken && isPublicAnalyticsEnvironment() ? (
          <div className="prototype-panel prototype-form">
            <h2>Analityka anonimowa</h2>
            <p>
              Analityka jest domyślnie włączona na publicznym adresie. PostHog może otrzymać stałe
              kategorie interakcji, takie jak odwiedzony ekran lub ukończony krok przepływu. Nie
              wysyłamy treści aplikacji, surowych parametrów adresu, identyfikatorów person ani nagrań sesji.
            </p>
            <p role="status">
              Aktualny wybór:{" "}
              {consent === "accepted"
                ? "analityka włączona"
                : consent === "declined"
                  ? "analityka wyłączona"
                  : "jeszcze nie wybrano"}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => updateConsent("accepted")}>Włącz analitykę</Button>
              <Button variant="outline" onClick={() => updateConsent("declined")}>
                Wyłącz analitykę
              </Button>
            </div>
          </div>
        ) : (
          <p>
            Analityka anonimowa nie jest podłączona w tej wersji, ponieważ nie skonfigurowano publicznego
            tokenu projektu PostHog.
          </p>
        )}
        <p>
          Możesz usunąć zmiany przyciskiem „Resetuj scenariusz” w ustawieniach lub wyczyścić dane
          witryny w przeglądarce. Hosting może prowadzić własne logi dostępu.
        </p>
      </div>
    </section>
  );
}
