/**
 * Lightweight bot detection for public forms: a hidden honeypot field that
 * people never see, and a minimum time between the form appearing and being sent.
 */
export function minFillTime(defaultMs: number) {
  const override = process.env.FORM_MIN_FILL_MS;
  if (override !== undefined && override !== "" && Number.isFinite(Number(override))) return Number(override);
  return defaultMs;
}

export function looksLikeSpam(data: { company_website?: string; fillMs?: number }, minFillMs: number) {
  if (data.company_website && data.company_website.trim() !== "") return true;
  return typeof data.fillMs === "number" && minFillMs > 0 && data.fillMs < minFillMs;
}
