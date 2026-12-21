import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApplicationRecord } from "./application-record";
import { companyVariant, type Application } from "./model";
import { usePrototype } from "./store";
import { CandidateNextStageBox, CandidatePassportTabContent, VariantBadge } from "./ab-simulation";
import posthog from "posthog-js";

const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

export function CandidateApplication({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const [confirming, setConfirming] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const statusRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<"status" | "trigger" | "confirm" | null>(null);
  const company = state.companies.find((item) => item.id === application.companyId);
  const variant = companyVariant(state, application.companyId);
  const terminal = ["withdrawn", "rejected", "hired"].includes(application.stage);

  useLayoutEffect(() => {
    const targets = { status: statusRef, trigger: triggerRef, confirm: confirmRef };
    if (focusAfter.current) targets[focusAfter.current].current?.focus();
    focusAfter.current = null;
  }, [confirming, application.stage]);

  return (
    <>
      <ApplicationRecord
        application={application}
        companyName={company?.name ?? ""}
        audience="candidate"
        history={application.events.map(({ stage, at }) => ({ stage, at }))}
        statusRef={statusRef}
        headerBadge={variant === "B" ? <VariantBadge variant="B" /> : undefined}
        extraSections={
          variant === "B"
            ? [
                {
                  value: "passport",
                  label: "Paszport",
                  content: <CandidatePassportTabContent application={application} />,
                },
              ]
            : []
        }
        footer={
          terminal ? (
            <p className="record-caption">
              {application.stage === "withdrawn"
                ? "Aplikacja została wycofana."
                : "Proces rekrutacyjny został zakończony."}
            </p>
          ) : confirming ? (
            <div className="record-withdrawal">
              <p>Czy na pewno chcesz wycofać aplikację?</p>
              <div className="record-actions">
                <Button
                  ref={confirmRef}
                  variant="destructive"
                  onClick={async () => {
                    focusAfter.current = "status";
                    if (await run({ type: "withdraw", applicationId: application.id })) {
                      if (posthogToken) posthog.capture("application_withdrawn");
                      setConfirming(false);
                      setAnnouncement("Aplikacja została wycofana.");
                    } else focusAfter.current = null;
                  }}
                >
                  Potwierdź wycofanie
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    focusAfter.current = "trigger";
                    setConfirming(false);
                  }}
                >
                  Anuluj
                </Button>
              </div>
            </div>
          ) : (
            <div className="record-withdrawal">
              <p className="record-caption">
                To kopia aplikacji z momentu wysłania. Późniejsze zmiany profilu jej nie zmieniają.
              </p>
              <div className="record-actions">
                <Button
                  ref={triggerRef}
                  variant="outline"
                  onClick={() => {
                    focusAfter.current = "confirm";
                    setConfirming(true);
                  }}
                >
                  Wycofaj aplikację
                </Button>
              </div>
            </div>
          )
        }
      >
        <CandidateNextStageBox application={application} />
      </ApplicationRecord>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
