export type ShareFn = (content: { message: string; title?: string }) => Promise<unknown>;

export type ExportShareResult = { ok: boolean; error?: string; bytes?: number };

/** Serialize export JSON exactly as shared (pretty-printed). */
export function serializeExportPayload(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

/**
 * Hand the GDPR/PDPA export payload to the OS share sheet via React Native `Share`
 * (expo-sharing is not installed). `share` is injectable for unit tests.
 * A dismissed sheet is not an error.
 */
export async function shareExportPayload(
  data: unknown,
  share?: ShareFn,
): Promise<ExportShareResult> {
  if (data === null || data === undefined) {
    return { ok: false, error: "Nothing to export yet." };
  }
  let message: string;
  try {
    message = serializeExportPayload(data);
  } catch {
    return { ok: false, error: "Export data couldn’t be prepared for sharing." };
  }
  try {
    const fn: ShareFn = share ?? (await import("react-native")).Share.share;
    await fn({ message, title: "OpenJobClaw data export" });
    return { ok: true, bytes: message.length };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Couldn’t open the share sheet.",
    };
  }
}
