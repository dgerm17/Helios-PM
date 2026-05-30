import { describe, it, expect } from "vitest";
import {
  deriveSlug,
  deriveCode,
  pickColor,
  mapVaultSubteam,
  mapVaultUser,
} from "../src/lib/org/subteamMap";

describe("deriveSlug", () => {
  it("lowercases and hyphenates", () => {
    expect(deriveSlug("Aero Design")).toBe("aero-design");
    expect(deriveSlug("Data Acquisition")).toBe("data-acquisition");
  });
  it("collapses runs and trims edge separators", () => {
    expect(deriveSlug("  Driver / Interface!! ")).toBe("driver-interface");
  });
});

describe("deriveCode", () => {
  it("uses word initials for multi-word names", () => {
    expect(deriveCode("Aero Design")).toBe("AD");
    expect(deriveCode("Data Acquisition")).toBe("DA");
  });
  it("uses up to three initials", () => {
    expect(deriveCode("Aero Manufacturing Team")).toBe("AMT");
  });
  it("falls back to first three letters for single words", () => {
    expect(deriveCode("Brakes")).toBe("BRA");
  });
});

describe("pickColor", () => {
  it("prefers an explicit color", () => {
    expect(pickColor(0, "#123456")).toBe("#123456");
  });
  it("falls back to a deterministic palette by index", () => {
    expect(pickColor(0)).toBe(pickColor(0));
    expect(pickColor(0)).not.toBe(pickColor(1));
  });
  it("ignores blank explicit colors", () => {
    expect(pickColor(0, "   ")).toBe(pickColor(0));
  });
});

describe("mapVaultSubteam", () => {
  it("derives code/slug/color when the row lacks them", () => {
    const s = mapVaultSubteam({ id: "id-1", name: "Aero Design" }, 0);
    expect(s.id).toBe("id-1");
    expect(s.slug).toBe("aero-design");
    expect(s.code).toBe("AD");
    expect(typeof s.color).toBe("string");
  });
  it("uses explicit columns when present (post-migration)", () => {
    const s = mapVaultSubteam(
      { id: "id-2", name: "Brakes", code: "BRK", slug: "brakes", color: "#F87171" },
      1,
    );
    expect(s.code).toBe("BRK");
    expect(s.slug).toBe("brakes");
    expect(s.color).toBe("#F87171");
  });
});

describe("mapVaultUser", () => {
  it("prefers display_name", () => {
    const u = mapVaultUser({ user_id: "u1", email: "a@asu.edu", display_name: "Lin Patel" });
    expect(u).toEqual({ id: "u1", name: "Lin Patel", email: "a@asu.edu" });
  });
  it("falls back to the email local part", () => {
    const u = mapVaultUser({ user_id: "u2", email: "areyes@asu.edu", display_name: null });
    expect(u.name).toBe("areyes");
  });
  it("falls back to 'User' when nothing is available", () => {
    const u = mapVaultUser({ user_id: "u3", email: null, display_name: "  " });
    expect(u.name).toBe("User");
    expect(u.email).toBeNull();
  });
});
