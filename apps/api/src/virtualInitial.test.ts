import { describe, expect, it } from "vitest";

import { initialValue } from "./virtualInitial.js";

describe("a virtual device's initial value", () => {
  it("is the profile's, else the type's zero, else none", () => {
    expect(initialValue({ valueType: "Float32", defaultValue: "7" })).toBe(7);
    expect(initialValue({ valueType: "Float32" })).toBe(0);
    expect(initialValue({ valueType: "Uint16" })).toBe(0);
    expect(initialValue({ valueType: "Bool" })).toBe(false);
    expect(initialValue({ valueType: "String" })).toBeNull();
    expect(initialValue({ valueType: "Float32Array" })).toBeNull();
    expect(initialValue(undefined)).toBeNull();
  });
});
