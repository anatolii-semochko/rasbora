/** The pure part of "central-wish": what value holds now, and which setting of the target process it makes. */

export interface Wish {
  name: string;
  /** the device the centre writes - a tag of this system's Modbus TCP / OPC UA server */
  deviceId: number;
  /** the process whose setting follows the wish: "heater.onBelow" - the section and the key in its config */
  processId: number;
  setting: string;
  /** added to the value - two rows with -0.2 and 0.2 make a band around a target */
  offset?: number;
  min: number;
  max: number;
  /** the site's own value - without a centre */
  own: number;
}

export type Source = "centre" | "held" | "own";
export const DEFAULTS = { silentAfterS: 30, holdMin: 10 };

/** Where the value comes from: the centre speaks; it is silent, its last wish still holds; the site's own. */
export function sourceOf(lastHeardAt: number | null, now: number, config: { silentAfterS?: number; holdMin?: number }): Source {
  if (lastHeardAt === null) return "own";
  const silentMs = now - lastHeardAt;
  const silentAfterMs = (config.silentAfterS ?? DEFAULTS.silentAfterS) * 1000;
  if (silentMs <= silentAfterMs) return "centre";
  return silentMs <= silentAfterMs + (config.holdMin ?? DEFAULTS.holdMin) * 60_000 ? "held" : "own";
}

/** The value now; `limited` - the centre asked for more or less than is allowed here. */
export function valueOf(wish: Wish, asked: number | null, source: Source): { value: number; limited: boolean } {
  if (source === "own" || asked === null || !Number.isFinite(asked)) return { value: wish.own, limited: false };
  const value = Math.min(wish.max, Math.max(wish.min, asked));
  return { value, limited: value !== asked };
}

const round = (x: number) => Math.round(x * 1000) / 1000;

/** The top-level section of the target's config with the value put in; null - it already holds it. */
export function patchOf(config: Record<string, any>, wish: Wish, value: number): Record<string, unknown> | null {
  const next = round(value + (wish.offset ?? 0));
  const [section, ...rest] = wish.setting.split(".");
  if (rest.length === 0) return config[section] === next ? null : { [section]: next };
  const patch = structuredClone(config[section] ?? {});
  const last = rest.pop()!;
  let at = patch;
  for (const k of rest) at = at[k] ??= {};
  if (at[last] === next) return null;
  at[last] = next;
  return { [section]: patch };
}
