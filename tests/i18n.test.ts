import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

function keys(obj: unknown, prefix = ""): string[] {
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("translations", () => {
  it("English and Hindi have identical keys", () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });
  it("has no empty strings", () => {
    for (const k of [...keys(en), ...keys(hi)]) expect(k).toBeTruthy();
    const flat = (o: unknown): string[] => Object.values(o as object).flatMap((v) => (typeof v === "object" ? flat(v) : [String(v)]));
    expect(flat(en).every((s) => s.trim().length > 0)).toBe(true);
    expect(flat(hi).every((s) => s.trim().length > 0)).toBe(true);
  });
});
