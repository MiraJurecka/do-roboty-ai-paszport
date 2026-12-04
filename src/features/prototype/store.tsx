import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePostHog } from "@posthog/react";
import {
  currentPerson,
  initialState,
  personProperties,
  transition,
  type Action,
  type State,
} from "./model";
import {
  parseState,
  readState,
  saveState,
  serializeState,
  STORAGE_KEY,
  type StoragePort,
} from "./storage";

const conflictMessage =
  "Inna karta zmieniła scenariusz. Zapis w tej karcie został zablokowany. Wyeksportuj swoje zmiany w ustawieniach, a następnie odśwież stronę. Import eksportu zastąpi nowszy scenariusz.";

function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function useStore() {
  const [loaded] = useState(() => readState(browserStorage()));
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [conflictState, setConflictState] = useState<State | null>(null);
  const latest = useRef(state);
  const snapshot = useRef(loaded.snapshot);
  const blockedRef = useRef(loaded.blocked);
  const conflict = useRef(false);
  const migrationStarted = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = queue.current.then(operation, operation);
    queue.current = result;
    return result;
  }
  function updateMemory(next: State) {
    latest.current = next;
    setState(next);
  }
  async function commit(next: State, replace = false, requirePersistence = false) {
    if (conflict.current) throw new Error(conflictMessage);
    if (blockedRef.current && !replace) {
      if (requirePersistence)
        throw new Error("Odzyskaj zapis w ustawieniach przed zapisaniem sesji.");
      updateMemory(next);
      setError("");
      return;
    }
    const storage = browserStorage();
    if (!storage || !navigator.locks) {
      const message = storage
        ? "Bezpieczny zapis między kartami jest niedostępny w tej przeglądarce. Wyeksportuj zmiany przed zamknięciem strony."
        : "Zapis w przeglądarce jest niedostępny. Wyeksportuj zmiany przed zamknięciem strony.";
      if (requirePersistence) throw new Error(message);
      updateMemory(next);
      setIssue(message);
      setError("");
      return;
    }
    await navigator.locks.request(STORAGE_KEY, () => {
      let actual: string | null;
      try {
        actual = storage.getItem(STORAGE_KEY);
      } catch {
        throw new Error(
          "Nie udało się odczytać zapisu. Wyeksportuj zmiany przed zamknięciem strony.",
        );
      }
      if (actual !== snapshot.current) {
        conflict.current = true;
        if (!replace) setConflictState(next);
        setIssue(conflictMessage);
        throw new Error(conflictMessage);
      }
      try {
        saveState(storage, next);
      } catch (e) {
        if (requirePersistence || replace) throw e;
        updateMemory(next);
        setIssue(e instanceof Error ? e.message : "Nie udało się zapisać zmian.");
        setError("");
        return;
      }
      snapshot.current = serializeState(next);
      updateMemory(next);
      setIssue("");
      setError("");
      if (replace) {
        blockedRef.current = false;
        setBlocked(false);
      }
    });
  }
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => {
    if (!loaded.migrationRequired || migrationStarted.current) return;
    migrationStarted.current = true;
    const migrate = async () => {
      try {
        await commitRef.current(loaded.state, false, true);
      } catch (e) {
        const detail = e instanceof Error ? ` ${e.message}` : "";
        setIssue(
          `Nie udało się zapisać danych w wersji 2. Nie uruchamiaj starszej wersji przed wyeksportowaniem kopii.${detail}`,
        );
      }
    };
    queue.current = queue.current.then(migrate, migrate);
  }, [loaded]);
  function run(action: Action) {
    return enqueue(async () => {
      try {
        await commit(
          transition(latest.current, action),
          false,
          action.type === "passport_save" || action.type === "passport_decision",
        );
        return true;
      } catch (e) {
        setError(
          e instanceof Error && e.name !== "ZodError"
            ? e.message
            : "Sprawdź poprawność i długość wprowadzonych danych.",
        );
        return false;
      }
    });
  }
  function importState(raw: string) {
    return enqueue(async () => {
      try {
        const next = parseState(raw);
        await commit(next, true);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Nie udało się zaimportować scenariusza.");
        return false;
      }
    });
  }
  function reset() {
    return enqueue(async () => {
      try {
        await commit(initialState(), true);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Nie udało się zresetować scenariusza.");
        return false;
      }
    });
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  return {
    state,
    issue,
    error,
    blocked,
    original: loaded.original,
    exportState: conflictState ?? state,
    run,
    importState,
    clearError: () => setError(""),
    reset,
  };
}
type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const posthog = usePostHog();
  const restoredPerson = useRef(currentPerson(store.state));
  const restoredIdentityReported = useRef(false);

  useEffect(() => {
    if (!posthog || restoredIdentityReported.current || !restoredPerson.current) return;
    posthog.identify(restoredPerson.current.id, personProperties(restoredPerson.current));
    restoredIdentityReported.current = true;
  }, [posthog]);

  const reset = async () => {
    const resetSucceeded = await store.reset();
    if (resetSucceeded) posthog?.reset();
    return resetSucceeded;
  };

  return <Context.Provider value={{ ...store, reset }}>{children}</Context.Provider>;
}
export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
