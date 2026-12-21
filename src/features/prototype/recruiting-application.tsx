import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApplicationRecord } from "./application-record";
import {
  companyVariant,
  nextStages,
  stageLabels,
  type Application,
  type ReasonCategory,
} from "./model";
import { usePrototype } from "./store";
import {
  EmployerPassportTabContent,
  RecruiterDecisionAndNextStagePanel,
  VariantBadge,
} from "./ab-simulation";
import posthog from "posthog-js";

const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

export function RecruitingApplication({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const [note, setNote] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const savedMeta = state.abExperiment?.decisionMeta[application.id];
  const [selectedReasons, setSelectedReasons] = useState<ReasonCategory[]>(
    savedMeta?.reasons ?? [],
  );
  const [reasonFragment, setReasonFragment] = useState(savedMeta?.fragment ?? "");
  const statusRef = useRef<HTMLSpanElement>(null);
  const pendingFocus = useRef(false);
  const company = state.companies.find((item) => item.id === application.companyId);
  const variant = companyVariant(state, application.companyId);
  const availableStages = nextStages[application.stage];

  function toggleReason(category: ReasonCategory) {
    setSelectedReasons((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  }

  useLayoutEffect(() => {
    if (pendingFocus.current) {
      statusRef.current?.focus();
      pendingFocus.current = false;
    }
  }, [application.stage]);

  return (
    <>
      <ApplicationRecord
        application={application}
        companyName={company?.name ?? ""}
        audience="employer"
        history={application.events}
        statusRef={statusRef}
        headerBadge={<VariantBadge variant={variant} />}
        extraSections={
          variant === "B"
            ? [
                {
                  value: "passport",
                  label: "Paszport",
                  content: <EmployerPassportTabContent application={application} />,
                },
              ]
            : []
        }
        footer={
          availableStages.length > 0 ? (
            <>
              <p className="record-caption">Notatka zapisze się w historii po zmianie etapu.</p>
              <div className="record-actions">
                {availableStages.map((stage) => (
                  <Button
                    key={stage}
                    variant={stage === "rejected" ? "outline" : "default"}
                    onClick={async () => {
                      pendingFocus.current = true;
                      const ok =
                        application.stage === "first_conversation_held" &&
                        selectedReasons.length > 0
                          ? await run({
                              type: "ab_stage_reason",
                              applicationId: application.id,
                              stage,
                              note,
                              reasons: selectedReasons,
                              fragment: reasonFragment,
                            })
                          : await run({
                              type: "stage",
                              applicationId: application.id,
                              stage,
                              note,
                            });
                      if (ok) {
                        if (posthogToken)
                          posthog.capture("application_stage_updated", {
                            application_stage: stage,
                          });
                        setNote("");
                        setAnnouncement(`Zapisano etap: ${stageLabels[stage]}.`);
                      } else pendingFocus.current = false;
                    }}
                  >
                    {stageLabels[stage]}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="record-caption">
              {stageLabels[application.stage]}. Brak kolejnych działań w tym procesie.
            </p>
          )
        }
      >
        <RecruiterDecisionAndNextStagePanel
          application={application}
          selectedReasons={selectedReasons}
          onToggleReason={toggleReason}
          reasonFragment={reasonFragment}
          onChangeFragment={setReasonFragment}
        />
        {availableStages.length > 0 ? (
          <>
            <h3>
              <label htmlFor="recruiting-note">Notatka rekrutacyjna</label>
            </h3>
            <p className="record-caption" id="recruiting-note-hint">
              Widoczna tylko pracodawcy w tym scenariuszu.
            </p>
            <Textarea
              id="recruiting-note"
              aria-label="Notatka rekrutacyjna (widoczna pracodawcy)"
              aria-describedby="recruiting-note-hint"
              maxLength={12000}
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Co warto sprawdzić w rozmowie?"
            />
          </>
        ) : null}
      </ApplicationRecord>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
