import { describe, expect, it } from "vitest";
import { addDays, AVG_DAYS_PER_MONTH } from "@/lib/dates";
import { fundraiseTimeline } from "@/lib/finance/fundraise";
import { runwayFrom, zeroCashDate, type Snapshot } from "@/lib/finance/runway";

const ASOF = "2026-07-15";
const at = (months: number) => addDays(ASOF, months * AVG_DAYS_PER_MONTH);

function snapshot(cashCents: number, netBurnCents: number): Snapshot {
  const runwayMonths = runwayFrom(cashCents, netBurnCents);
  return { asOf: ASOF, cashCents, months: [], grossBurnCents: Math.max(netBurnCents, 0), netBurnCents, runwayMonths, zeroCashDate: zeroCashDate(ASOF, runwayMonths), burnMonths: 3, burnPeriod: null };
}

const DEFAULTS = { raiseMonths: 6, bufferMonths: 3, targetMonths: 24 };

describe("fundraiseTimeline", () => {
  it("works back from the run-out date: start when the raise plus the buffer is all that's left", () => {
    // $2.4M at $100k/month: 24 months. Start 9 months before the end, at month 15; close at month 21.
    const t = fundraiseTimeline(snapshot(2_400_000_00, 100_000_00), DEFAULTS);
    expect(t.status).toBe("on_track");
    expect(t.runOutDate).toBe(at(24));
    expect(t.startByDate).toBe(at(15));
    expect(t.closeByDate).toBe(at(21));
    expect(t.monthsUntilStart).toBeCloseTo(15, 10);
    // At close, 3 months ($300k) left; 24 months at $100k is $2.4M, so raise $2.1M.
    expect(t.raiseCents).toBe(2_100_000_00);
  });

  it("rounds the amount up to the next $10,000, in whole cents", () => {
    // On schedule it closes with the 3-month buffer left: 3 × 87,654.32 = 262,962.96.
    const t = fundraiseTimeline(snapshot(2_400_000_00, 87_654_32), DEFAULTS);
    // 24 × 87,654.32 = 2,103,703.68, less 262,962.96 = 1,840,740.72 → 1,850,000.
    expect(t.raiseCents).toBe(1_850_000_00);
    expect(Number.isInteger(t.raiseCents)).toBe(true);
  });

  it("says to start now when the start date has passed but a round can still close in time", () => {
    // 8 months left: past the 9-month start point, more than the 6 a round takes.
    const t = fundraiseTimeline(snapshot(800_000_00, 100_000_00), DEFAULTS);
    expect(t.status).toBe("start_now");
    expect(t.startByDate).toBe(at(-1));
    expect(t.monthsUntilStart).toBeCloseTo(-1, 10);
    // Starting today, it closes in 6 months, with 2 months ($200k) left.
    expect(t.closeByDate).toBe(at(6));
    expect(t.raiseCents).toBe(2_200_000_00);
  });

  it("warns when the cash runs out before a typical round could close", () => {
    const t = fundraiseTimeline(snapshot(400_000_00, 100_000_00), DEFAULTS);
    expect(t.status).toBe("too_late");
    expect(t.runOutDate).toBe(at(4));
    // Starting now, it would close at month 6, two months ($200k) after the cash is gone: that gap is
    // owed before the 24 months start.
    expect(t.raiseCents).toBe(2_600_000_00);
  });

  it("has no deadline when the company is cash-flow positive", () => {
    const t = fundraiseTimeline(snapshot(500_000_00, -10_000_00), DEFAULTS);
    expect(t).toEqual({ status: "not_needed", runOutDate: null, startByDate: null, closeByDate: null, monthsUntilStart: null, raiseCents: null });
  });

  it("takes the founder's own assumptions, within sensible bounds", () => {
    const t = fundraiseTimeline(snapshot(2_400_000_00, 100_000_00), { raiseMonths: 4, bufferMonths: 6, targetMonths: 18 });
    expect(t.startByDate).toBe(at(14));
    expect(t.closeByDate).toBe(at(18));
    expect(t.raiseCents).toBe(1_200_000_00);
    expect(() => fundraiseTimeline(snapshot(1, 1), { raiseMonths: 0, bufferMonths: 3, targetMonths: 24 })).toThrow();
    expect(() => fundraiseTimeline(snapshot(1, 1), { raiseMonths: 6, bufferMonths: 3, targetMonths: 61 })).toThrow();
    expect(() => fundraiseTimeline(snapshot(1, 1), { raiseMonths: 6.5, bufferMonths: 3, targetMonths: 24 })).toThrow();
  });

  it("is deterministic", () => {
    expect(fundraiseTimeline(snapshot(987_654_32, 61_234_56), DEFAULTS)).toEqual(fundraiseTimeline(snapshot(987_654_32, 61_234_56), DEFAULTS));
  });

  it("doesn't overflow, or advise a raise in another century, when the runway is decades long", () => {
    const cases: [number, number][] = [[10_000_000_00, 1_00], [1_000_000_00, 1], [1_000_000_00, 500_00]];
    for (const [cash, burn] of cases) {
      const t = fundraiseTimeline(snapshot(cash, burn), DEFAULTS);
      expect(t.status).toBe("far_off");
      expect(t).toMatchObject({ startByDate: null, closeByDate: null, raiseCents: null });
    }
  });

  it("counts an overdraft in what to raise, and says the cash has already run out", () => {
    // −$100k at $50k/month: out already. A round started now closes in 6 months: $100k + $300k owed first.
    const t = fundraiseTimeline(snapshot(-100_000_00, 50_000_00), DEFAULTS);
    expect(t.status).toBe("already_out");
    expect(t.raiseCents).toBe(24 * 50_000_00 + 100_000_00 + 6 * 50_000_00);
  });

  it("treats a start-by date that rounds to today as on track", () => {
    // $449,500 at $50k/month: 8.99 months, so the start-by date is a few hours ago: still today.
    const t = fundraiseTimeline(snapshot(449_500_00, 50_000_00), DEFAULTS);
    expect(t.startByDate).toBe(ASOF);
    expect(t.status).toBe("on_track");
  });

  it("treats a start-by date of today as on track, not passed", () => {
    // $450k at $50k/month: 9 months, exactly the round plus the buffer.
    const t = fundraiseTimeline(snapshot(450_000_00, 50_000_00), DEFAULTS);
    expect(t.status).toBe("on_track");
    expect(t.startByDate).toBe(ASOF);
  });
});

describe("startWhen", () => {
  it("says when to start in words a founder reads at a glance", async () => {
    const { startWhen } = await import("@/lib/finance/fundraise");
    expect(startWhen(0)).toBe("today");
    expect(startWhen(0.02)).toBe("in about 1 day");
    expect(startWhen(0.5)).toBe("in about 15 days");
    expect(startWhen(3.24)).toBe("about 3.2 months from now");
    expect(startWhen(1.02)).toBe("about 1 month from now");
  });
});
