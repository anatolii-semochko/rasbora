/**
 * What a virtual device holds before anything writes it. Without a value its reads fail and EdgeX soon marks it DOWN -
 * then it takes no command either (found 2027-01-02: a set point added in the UI).
 */
export function initialValue(p: { valueType?: string; defaultValue?: string } | undefined): number | boolean | string | null {
  const given = p?.defaultValue;
  // typed: the device-service takes a seed as it is, "0" is not a number to it
  if (p?.valueType === "Bool") return given === "true";
  if (/^(Float|Int|Uint)\d+$/.test(p?.valueType ?? "")) return Number.isFinite(Number(given)) ? Number(given) : 0;
  return given || null;
}
