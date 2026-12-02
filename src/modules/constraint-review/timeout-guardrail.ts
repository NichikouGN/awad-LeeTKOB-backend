export class ModelTimeoutError extends Error {
  constructor() {
    super("model-timeout");
  }
}

/**
 * Timeout guardrail: races a model call against a hard deadline,
 * aborting the AbortController and throwing ModelTimeoutError on expiry.
 */
export async function withModelTimeout<T>(
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ModelTimeoutError());
    }, timeoutMs);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
