type RecoveryOptions = {
  isActive: () => boolean;
  onRetry: (error: unknown) => void | Promise<void>;
  wait?: (ms: number) => Promise<void>;
};

// Keep the current step until it succeeds or the operator cancels the session.
export async function recoverSessionStep<T>(operation: () => Promise<T>, options: RecoveryOptions): Promise<T> {
  const wait = options.wait ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  while (options.isActive()) {
    try {
      const result = await operation();
      if (options.isActive()) return result;
    } catch (error) {
      if (!options.isActive()) break;
      await options.onRetry(error);
      await wait(1000);
    }
  }
  const cancelled = new Error('Session cancelled.');
  cancelled.name = 'AbortError';
  throw cancelled;
}
