import posthog from "posthog-js";

type PrototypeLogAttributes = Record<string, string | number | boolean>;

export function logPrototypeWorkflow(message: string, attributes: PrototypeLogAttributes) {
  posthog.logger.info(message, attributes);
}
