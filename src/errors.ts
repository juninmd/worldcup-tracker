/** A failure the person can act on (no network, source down, missing setting). Its message says it all. */
export class ExpectedError extends Error {}

/** What the CLI prints when a command fails: one line for an expected failure, the whole error for a bug. */
export const describeFailure = (err: unknown): unknown => (err instanceof ExpectedError ? `erro: ${err.message}` : err);
