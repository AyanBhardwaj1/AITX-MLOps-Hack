import { describe, expect, it } from "vitest";
import { categoryName, formatCompactDollars, formatDate, formatDay, formatMoney, formatMonth } from "@/lib/format";

describe("display formatting", () => {
  it("formats ISO dates in UTC so server and browser agree", () => {
    expect(formatDate("2027-11-03")).toBe("Nov 3, 2027");
    expect(formatDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(formatDay("2026-11-15")).toBe("Nov 15");
    expect(formatMonth("2026-10")).toBe("Oct ’26");
  });

  it("drops cents only when the amount is whole dollars", () => {
    expect(formatMoney(80_000)).toBe("$800");
    expect(formatMoney(11_999)).toBe("$119.99");
    expect(formatCompactDollars(1_000_000)).toBe("$1M");
    expect(formatCompactDollars(750_000)).toBe("$750K");
  });

  it("humanizes category keys", () => {
    expect(categoryName("ai_api")).toBe("AI APIs");
    expect(categoryName("legal_accounting")).toBe("legal & accounting");
    expect(categoryName("software")).toBe("software");
  });
});

describe("typed cash amounts", () => {
  it("reads dollars as exact integer cents, never through a float", async () => {
    const { parseDollarsToCents } = await import("@/lib/money");
    expect(parseDollarsToCents("1,234,567.89")).toBe(123_456_789);
    expect(parseDollarsToCents(" $ 0.29 ")).toBe(29);
    expect(parseDollarsToCents("482000")).toBe(48_200_000);
    expect(parseDollarsToCents("10.5")).toBe(1_050);
    expect(parseDollarsToCents("99999999999.99")).toBe(9_999_999_999_999);
    // Past what a number holds exactly: refused rather than rounded.
    expect(parseDollarsToCents("90071992547409.93")).toBeNull();
    for (const bad of ["", "-5", "1.234", "abc", "1e6", "1.2.3", "."]) expect(parseDollarsToCents(bad)).toBeNull();
    // The same ceiling the server enforces, so the browser never sends what will be refused.
    const { MAX_CASH_CENTS } = await import("@/lib/money");
    expect(parseDollarsToCents("100,000,000,000")).toBe(MAX_CASH_CENTS);
    expect(parseDollarsToCents("100,000,000,000.01")).toBeNull();
  });
});

describe("the grader's cash box", () => {
  it("reads typed dollars exactly, an overdraft included, and nothing else", async () => {
    const { parseCashInput } = await import("@/lib/money");
    expect(parseCashInput("$1,234.50")).toBe(123_450);
    expect(parseCashInput(" 952350 ")).toBe(95_235_000);
    expect(parseCashInput("-5,000")).toBe(-500_000);
    expect(Object.is(parseCashInput("-0"), 0)).toBe(true);
    for (const bad of ["0x10", "0b11", "1e3", "", "12.345", "--5", "1-", "abc", "200000000000"]) expect(parseCashInput(bad)).toBeNull();
  });
});

describe("the Runway over time sentence", () => {
  it("states the change as the difference of the two runways it shows", async () => {
    const { runwayTrendVerdict } = await import("@/lib/format");
    // 2.04 → 1.16 shows as 2.0 → 1.2, so the change is 0.8, not the unrounded 0.88 → 0.9.
    expect(runwayTrendVerdict({ date: "2026-05-01", runwayMonths: 2.04 }, { date: "2026-10-26", runwayMonths: 1.16 })).toBe(
      "Runway shrank by 0.8 months since May 1, 2026: 2.0 → 1.2.",
    );
    expect(runwayTrendVerdict({ date: "2026-05-01", runwayMonths: 12.24 }, { date: "2026-10-26", runwayMonths: 12.21 })).toBe("Runway has held at about 12.2 months since May 1, 2026.");
    expect(runwayTrendVerdict({ date: "2026-05-01", runwayMonths: Infinity }, { date: "2026-10-26", runwayMonths: 12 })).toMatch(/no end date/);
    expect(runwayTrendVerdict({ date: "2026-05-01", runwayMonths: 9.96 }, { date: "2026-10-26", runwayMonths: 12.04 })).toBe("Runway grew by 2.0 months since May 1, 2026: 10.0 → 12.0.");
  });
});

describe("percentText", () => {
  it("never prints minus zero", async () => {
    const { percentText } = await import("@/lib/format");
    expect(percentText(-0.00001)).toBe("0.0%");
    expect(percentText(-0.00001, true)).toBe("0.0%");
    expect(percentText(0.0123, true)).toBe("+1.2%");
    expect(percentText(-0.0123, true)).toBe("-1.2%");
    expect(percentText(0.05)).toBe("5.0%");
  });
});

describe("formatSignedDollars", () => {
  it("signs a change, and shows one that rounds to nothing as plain $0", async () => {
    const { formatSignedDollars } = await import("@/lib/money");
    expect(formatSignedDollars(120_000)).toBe("+$1,200");
    expect(formatSignedDollars(-8_000)).toBe("−$80");
    expect(formatSignedDollars(24)).toBe("$0");
    expect(formatSignedDollars(-49)).toBe("$0");
    expect(formatSignedDollars(0)).toBe("$0");
  });
});

describe("categoryLabel", () => {
  it("capitalises a category standing on its own, keeping AI APIs as written", async () => {
    const { categoryLabel } = await import("@/lib/format");
    expect(categoryLabel("software")).toBe("Software");
    expect(categoryLabel("legal_accounting")).toBe("Legal & accounting");
    expect(categoryLabel("ai_api")).toBe("AI APIs");
  });
});

describe("describeHireRunwayCost", () => {
  it("says the runway a hire costs in months and days, or why it costs none", async () => {
    const { describeHireRunwayCost } = await import("@/lib/format");
    expect(describeHireRunwayCost({ kind: "days", days: 39, months: 1, extraDays: 9 })).toBe("1 month and 9 days");
    expect(describeHireRunwayCost({ kind: "days", days: 70, months: 2, extraDays: 9 })).toBe("2 months and 9 days");
    expect(describeHireRunwayCost({ kind: "days", days: 61, months: 2, extraDays: 0 })).toBe("2 months");
    expect(describeHireRunwayCost({ kind: "days", days: 1, months: 0, extraDays: 1 })).toBe("1 day");
    expect(describeHireRunwayCost({ kind: "days", days: 0, months: 0, extraDays: 0 })).toBe("less than a day");
    expect(describeHireRunwayCost({ kind: "after_runout" })).toBe("none: the cash runs out before they'd start");
    expect(describeHireRunwayCost({ kind: "starts_burning" })).toBe("you'd stop being cash-flow positive");
    expect(describeHireRunwayCost({ kind: "still_positive" })).toBe("none: you'd still be cash-flow positive");
  });
});

describe("describeHireRunwayCost: wording from review", () => {
  it("says 'about N months' instead of 'N months and 30 days', and names the capped and run-out cases", async () => {
    const { describeHireRunwayCost } = await import("@/lib/format");
    expect(describeHireRunwayCost({ kind: "days", days: 60, months: 1, extraDays: 30 })).toBe("about 2 months");
    expect(describeHireRunwayCost({ kind: "days", days: 91, months: 2, extraDays: 30 })).toBe("about 3 months");
    expect(describeHireRunwayCost({ kind: "over" })).toBe("over 5 years");
    expect(describeHireRunwayCost({ kind: "already_out" })).toBe("none: the cash has already run out");
  });
});
