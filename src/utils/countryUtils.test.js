import { resolveCountryIso, resolveOptionalCountryIso } from "./countryUtils";

describe("resolveCountryIso", () => {
  it("returns US for null", () => {
    expect(resolveCountryIso(null)).toBe("US");
  });

  it("returns US for undefined", () => {
    expect(resolveCountryIso(undefined)).toBe("US");
  });

  it("returns US for empty string", () => {
    expect(resolveCountryIso("")).toBe("US");
  });

  it("returns ISO as-is when already a valid ISO Alpha-2 code", () => {
    expect(resolveCountryIso("US")).toBe("US");
  });

  it("returns correct ISO for another valid Alpha-2 code", () => {
    expect(resolveCountryIso("AR")).toBe("AR");
  });

  it("converts full country name to ISO Alpha-2", () => {
    expect(resolveCountryIso("United States")).toBe("US");
  });

  it("converts another full country name to ISO Alpha-2", () => {
    expect(resolveCountryIso("Argentina")).toBe("AR");
  });

  it("falls back to US for unrecognized string", () => {
    expect(resolveCountryIso("Narnia")).toBe("US");
  });
});

describe("resolveOptionalCountryIso", () => {
  it("returns empty string for null, undefined, or whitespace", () => {
    expect(resolveOptionalCountryIso(null)).toBe("");
    expect(resolveOptionalCountryIso(undefined)).toBe("");
    expect(resolveOptionalCountryIso("")).toBe("");
    expect(resolveOptionalCountryIso("   ")).toBe("");
  });

  it("returns uppercase ISO Alpha-2 code for valid codes", () => {
    expect(resolveOptionalCountryIso("CH")).toBe("CH");
    expect(resolveOptionalCountryIso("ch")).toBe("CH");
    expect(resolveOptionalCountryIso(" US ")).toBe("US");
  });

  it("converts full country names to ISO Alpha-2", () => {
    expect(resolveOptionalCountryIso("Switzerland")).toBe("CH");
    expect(resolveOptionalCountryIso("United States")).toBe("US");
  });

  it("preserves trimmed unrecognized non-empty values", () => {
    expect(resolveOptionalCountryIso(" XX ")).toBe("XX");
  });
});
