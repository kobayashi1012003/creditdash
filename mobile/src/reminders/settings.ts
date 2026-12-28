/** What the user chose about reminders. Kept on this phone, since it is this phone that sends them. */
export type ReminderSettings = {
  /** Null until they have answered, so the offer shows once. */
  on: boolean | null;
  hour: number;
  minute: number;
  /** Cards to leave out, by id. */
  muted: string[];
};

export const DEFAULT_SETTINGS: ReminderSettings = { on: null, hour: 10, minute: 0, muted: [] };

/** Whatever was stored, as settings that are safe to use. */
export function cleanSettings(raw: string | null): ReminderSettings {
  let v: Partial<Record<keyof ReminderSettings, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "{}");
    if (typeof parsed === "object" && parsed !== null) v = parsed;
  } catch {
    // Unreadable: the defaults, which send nothing until they are asked.
  }
  const within = (n: unknown, max: number, fallback: number) =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max ? n : fallback;
  return {
    on: typeof v.on === "boolean" ? v.on : null,
    hour: within(v.hour, 23, DEFAULT_SETTINGS.hour),
    minute: within(v.minute, 59, DEFAULT_SETTINGS.minute),
    muted: Array.isArray(v.muted) ? v.muted.filter((x): x is string => typeof x === "string") : [],
  };
}
