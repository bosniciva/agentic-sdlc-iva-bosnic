import type { ReactElement } from "react";

/**
 * Renders one user-facing submission message (re-sign-in prompt, 422
 * rejection reason, confirmation, …). Never shows raw status codes,
 * stack traces, or token values.
 */
export function SubmissionMessage({
  message,
}: {
  message: string;
}): ReactElement {
  return (
    <p className="submission-message" role="alert">
      {message}
    </p>
  );
}
