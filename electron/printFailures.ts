export type PrintFailure = {
  imagePath: string;
  printerName: string;
  error: string;
  failedAt: string;
};

// Owned by the main process, so closing/reopening admin retains pending failures.
export class PrintFailures {
  private failures = new Map<string, PrintFailure>();

  list() { return Array.from(this.failures.values()).reverse(); }

  record(imagePath: string, printerName: string, result: { ok: boolean; error?: string }) {
    if (result.ok) this.failures.delete(imagePath);
    else this.failures.set(imagePath, {
      imagePath, printerName, error: result.error || 'Print failed.', failedAt: new Date().toISOString()
    });
  }
}
