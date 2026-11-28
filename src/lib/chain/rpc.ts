export interface RpcRetryOptions {
  attempts?: number;
  baseDelayMs?: number;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message.toLowerCase() : "";
}

function isTransientRpcError(error: unknown): boolean {
  const message = errorMessage(error);
  return [
    "429",
    "502",
    "503",
    "504",
    "fetch failed",
    "network error",
    "timed out",
    "timeout",
    "too many requests",
    "temporarily unavailable",
  ].some((part) => message.includes(part));
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function withRpcRetry<T>(
  operation: () => Promise<T>,
  options: RpcRetryOptions = {}
): Promise<T> {
  const attempts = options.attempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 300;
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 5) {
    throw new Error("RPC retry attempts must be an integer between 1 and 5.");
  }
  if (!Number.isFinite(baseDelayMs) || baseDelayMs < 0) {
    throw new Error("RPC retry delay must be a non-negative number.");
  }

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error: unknown) {
      if (attempt === attempts - 1 || !isTransientRpcError(error)) {
        throw error;
      }
      await wait(baseDelayMs * 2 ** attempt);
    }
  }

  throw new Error("The Solana RPC request could not be completed.");
}
