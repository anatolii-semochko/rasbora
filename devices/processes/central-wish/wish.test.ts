import { describe, expect, it } from "vitest";
import { patchOf, sourceOf, valueOf, type Wish } from "./wish.ts";

const NOW = Date.parse("2027-01-02T12:00:00Z");
const wish: Wish = {
  name: "Water", deviceId: 1, processId: 2, min: 22, max: 26, own: 25,
  setting: "heater.onBelow", offset: -0.2,
};

describe("a wish of the centre", () => {
  it("comes from the centre, is held while it is silent, then the site's own", () => {
    const at = (s: number) => sourceOf(NOW - s * 1000, NOW, { silentAfterS: 30, holdMin: 1 });
    expect([at(5), at(31), at(90), at(91)]).toEqual(["centre", "held", "held", "own"]);
    expect(sourceOf(null, NOW, {})).toBe("own");
  });
  it("is kept within the limits", () => {
    expect(valueOf(wish, 24, "centre")).toEqual({ value: 24, limited: false });
    expect(valueOf(wish, 31, "held")).toEqual({ value: 26, limited: true });
    expect(valueOf(wish, 24, "own")).toEqual({ value: 25, limited: false });
    expect(valueOf(wish, null, "centre").value).toBe(25);
  });
  it("changes only its setting, and only when it differs", () => {
    const config = { heater: { onBelow: 24.8, offAbove: 25.2, stopOnNoFlow: true }, uv: { on: true } };
    expect(patchOf(config, wish, 24)).toEqual({ heater: { onBelow: 23.8, offAbove: 25.2, stopOnNoFlow: true } });
    expect(patchOf(config, wish, 25)).toBeNull();
    expect(config.heater.onBelow).toBe(24.8);
    expect(patchOf({}, wish, 25)).toEqual({ heater: { onBelow: 24.8 } });
    expect(patchOf({}, { ...wish, setting: "reserve", offset: 0 }, 30)).toEqual({ reserve: 30 });
  });
});
