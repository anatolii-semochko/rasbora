import { describe, expect, it } from "vitest";

import { pathValue } from "./seriesValue.js";

describe("pathValue", () => {
  it("reads the loggable values first, then the plain metrics", () => {
    expect(pathValue({ values: { "heat.cop": 3.2 } }, "heat.cop")).toBe(3.2);
    expect(pathValue({ cpu: 41 }, "cpu")).toBe(41);
    expect(pathValue({ cpu: 41, values: { cpu: 42 } }, "cpu")).toBe(42);
    expect(pathValue({ cpu: 41 }, "ram")).toBeUndefined();
    expect(pathValue(undefined, "cpu")).toBeUndefined();
  });
});
