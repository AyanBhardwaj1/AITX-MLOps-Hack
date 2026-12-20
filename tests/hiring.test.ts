import { describe, expect, it } from "vitest";
import type { MonthHistory } from "@/lib/finance/history";
import { hireCost, hireMonthlyCostCents } from "@/lib/finance/hiring";
import { runwayFrom, zeroCashDate, type Snapshot } from "@/lib/finance/runway";

const ASOF = "2026-07-15";

/** A snapshot with flat burn: only the fields the hiring maths reads. */
function snapshot(cashCents: number, netBurnCents: number, grossBurnCents = Math.max(netBurnCents, 0) + 20_000_00): Snapshot {
  const runwayMonths = runwayFrom(cashCents, netBurnCents);
  return {
    asOf: ASOF,
    cashCents,
    months: [],
    grossBurnCents,
    netBurnCents,
    runwayMonths,
    zeroCashDate: zeroCashDate(ASOF, runwayMonths),
    burnMonths: 3,
    burnPeriod: { from: "2026-04-01", to: "2026-06-30", months: 3 },
  };
}

/** Six whole months of history with revenue growing by `g` a month and flat spend. */
function history(revenueStartCents: number, g: number, outflowCents: number): MonthHistory[] {
  return Array.from({ length: 6 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}`,
    inflowCents: Math.round(revenueStartCents * (1 + g) ** i),
    outflowCents,
    softwareCents: 0,
  }));
}

const flat = history(0, 0, 100_000_00);

describe("hireMonthlyCostCents", () => {
  it("adds the overhead to the salary, in whole cents", () => {
    expect(hireMonthlyCostCents({ monthlySalaryCents: 10_000_00, overheadPct: 20 })).toBe(12_000_00);
    expect(hireMonthlyCostCents({ monthlySalaryCents: 333_33, overheadPct: 15 })).toBe(38_333);
    expect(hireMonthlyCostCents({ monthlySalaryCents: 8_000_00, overheadPct: 0 })).toBe(8_000_00);
  });
  it("refuses a salary or overhead that isn't a sensible whole number", () => {
    expect(() => hireMonthlyCostCents({ monthlySalaryCents: -1, overheadPct: 0 })).toThrow();
    expect(() => hireMonthlyCostCents({ monthlySalaryCents: 1.5, overheadPct: 0 })).toThrow();
    expect(() => hireMonthlyCostCents({ monthlySalaryCents: 10_000_00, overheadPct: 101 })).toThrow();
  });
});

describe("hireCost", () => {
  it("prices a hire starting now in days of runway, at today's burn", () => {
    // 12 months of runway; an all-in $12,000/month hire takes it to 1.2M / 112k = 10.71 months.
    const c = hireCost({ snapshot: snapshot(1_200_000_00, 100_000_00), history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 0 } });
    expect(c.monthlyCostCents).toBe(12_000_00);
    expect(c.runway.beforeMonths).toBe(12);
    expect(c.runway.afterMonths).toBeCloseTo(1_200_000 / 112_000, 10);
    expect(c.cost).toEqual({ kind: "days", days: 39, months: 1, extraDays: 9 });
    expect(c.runway.afterDate).toBe(zeroCashDate(ASOF, 1_200_000 / 112_000));
  });

  it("only charges the months after the hire starts", () => {
    // Six months at today's burn leave 600k; then 600k / 112k = 5.36 more months.
    const c = hireCost({ snapshot: snapshot(1_200_000_00, 100_000_00), history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 6 } });
    expect(c.runway.afterMonths).toBeCloseTo(6 + 600_000 / 112_000, 10);
    expect(c.cost).toEqual({ kind: "days", days: 20, months: 0, extraDays: 20 });
  });

  it("costs nothing when the cash runs out before the start date", () => {
    const c = hireCost({ snapshot: snapshot(1_200_000_00, 100_000_00), history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 13 } });
    expect(c.cost).toEqual({ kind: "after_runout" });
    expect(c.runway.afterMonths).toBe(c.runway.beforeMonths);
  });

  it("says when a cash-flow-positive company would start burning, or stays positive", () => {
    const positive = snapshot(500_000_00, -5_000_00);
    const big = hireCost({ snapshot: positive, history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 0 } });
    expect(big.cost).toEqual({ kind: "starts_burning" });
    expect(big.runway.beforeMonths).toBe(Number.POSITIVE_INFINITY);
    // Net burn becomes 12,000 − 5,000 = 7,000 a month.
    expect(big.runway.afterMonths).toBeCloseTo(500_000 / 7_000, 10);
    expect(big.runway.afterDate).toBe(zeroCashDate(ASOF, 500_000 / 7_000));
    const small = hireCost({ snapshot: positive, history: flat, plan: { monthlySalaryCents: 2_500_00, overheadPct: 20, startMonth: 0 } });
    expect(small.cost).toEqual({ kind: "still_positive" });
    expect(small.runway.afterDate).toBeNull();
  });

  it("says whether the company is still default alive with the hire", () => {
    // Revenue growing 15% a month on top of $60k: profitable within the horizon, on $1.5M.
    const growing = history(60_000_00, 0.15, 150_000_00);
    const s = snapshot(1_500_000_00, 150_000_00 - 60_000_00 * 1.15 ** 5);
    const modest = hireCost({ snapshot: s, history: growing, plan: { monthlySalaryCents: 5_000_00, overheadPct: 20, startMonth: 1 } });
    expect(modest.defaultAlive).toEqual({ before: true, after: true });
    const heavy = hireCost({ snapshot: s, history: growing, plan: { monthlySalaryCents: 250_000_00, overheadPct: 20, startMonth: 1 } });
    expect(heavy.defaultAlive).toEqual({ before: true, after: false });
  });

  it("is deterministic", () => {
    const args = { snapshot: snapshot(900_000_00, 75_000_00), history: flat, plan: { monthlySalaryCents: 14_583_33, overheadPct: 25, startMonth: 2 } };
    expect(hireCost(args)).toEqual(hireCost(args));
  });
});

describe("hireCost: edge cases from review", () => {
  it("caps a cost beyond five years, as every other 'runway it costs' figure does", async () => {
    const { RUNWAY_COST_CAP_DAYS } = await import("@/lib/finance/runway");
    // $1M at $500/month: 2,000 months today; a $12k/month hire takes it to about 81.
    const c = hireCost({ snapshot: snapshot(1_000_000_00, 500_00), history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 0 } });
    expect(c.cost).toEqual({ kind: "over" });
    expect(RUNWAY_COST_CAP_DAYS).toBeGreaterThan(0);
  });
  it("says the cash has already run out, rather than that it runs out before they start", () => {
    const c = hireCost({ snapshot: snapshot(-10_00, 50_000_00), history: flat, plan: { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 0 } });
    expect(c.cost).toEqual({ kind: "already_out" });
  });
});
