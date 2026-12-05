export type RetryPolicy = {
  attempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  canRetry: (error: unknown) => boolean;
};

export async function retry<T>(
  operation: () => Promise<T>,
  sleep: (delayMs: number) => Promise<void>,
  policy: RetryPolicy,
): Promise<T> {
  let delayMs = policy.initialDelayMs;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= policy.attempts) throw error;
      if (!policy.canRetry(error)) throw error;

      await sleep(Math.min(delayMs, policy.maxDelayMs));
      delayMs = Math.min(delayMs * 2, policy.maxDelayMs);
    }
  }
}

// Retry transient failures on repeatable operations.
export const defaultBackoff = {
  attempts: 4,
  initialDelayMs: 200,
  maxDelayMs: 2_000,
} satisfies Omit<RetryPolicy, 'canRetry'>;
