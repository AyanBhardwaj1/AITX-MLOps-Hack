import { z } from "zod";
import { AVG_DAYS_PER_MONTH } from "../dates";
import type { Cents, IsoDate } from "../types";
import type { MonthHistory } from "./history";
import { RUNWAY_COST_CAP_DAYS, runwayFrom, zeroCashDate, type Snapshot } from "./runway";
import { HORIZON_MONTHS, projectScenario } from "./scenario";

/** The latest start the planner offers, in months from today. */
export const MAX_HIRE_START_MONTH = 24;
/** A typical all-in load on salary (payroll taxes, benefits, equipment), as a starting suggestion. */
export const DEFAULT_OVERHEAD_PCT = 20;

const salary = z.object({
  /** Gross monthly salary, in cents. */
  monthlySalaryCents: z.number().int().min(0).max(10_000_000_00),
  /** Payroll taxes, benefits and the rest, as a whole percentage of salary. */
  overheadPct: z.number().int().min(0).max(100),
});
const plan = salary.extend({
  /** Months from today until the hire starts (0 = now). */
  startMonth: z.number().int().min(0).max(Math.min(MAX_HIRE_START_MONTH, HORIZON_MONTHS)),
});
export type HirePlan = z.input<typeof plan>;

/** What the hire costs a month, all in: salary plus overhead, rounded to the cent. */
export function hireMonthlyCostCents(input: z.input<typeof salary>): Cents {
  const s = salary.parse(input);
  return Math.round((s.monthlySalaryCents * (100 + s.overheadPct)) / 100);
}

export type HireRunwayCost =
  /** Runway shortened by this many days (split into whole months and the days left over). */
  | { kind: "days"; days: number; months: number; extraDays: number }
  /** More than five years, where "runway it costs" stops counting days. */
  | { kind: "over" }
  /** The cash has already run out (an overdraft counted in). */
  | { kind: "already_out" }
  /** The cash runs out before the hire would start: it doesn't change the run-out date. */
  | { kind: "after_runout" }
  /** Cash-flow positive today; with the hire, cash would start running down. */
  | { kind: "starts_burning" }
  /** Cash-flow positive today and still so with the hire. */
  | { kind: "still_positive" };

export interface HireCost {
  monthlyCostCents: Cents;
  /** Today's headline runway (flat burn) and with the hire, with the dates the cash runs out (null: it doesn't). */
  runway: { beforeMonths: number; afterMonths: number; beforeDate: IsoDate | null; afterDate: IsoDate | null };
  cost: HireRunwayCost;
  /** Default alive (profitable before the cash runs out, on the measured revenue trend), without and with the hire. */
  defaultAlive: { before: boolean; after: boolean };
}

/**
 * What one hire costs in runway. The runway figures use today's burn, held flat, like the headline
 * runway and every "runway it costs" figure. Default alive uses the planner's projection, with
 * revenue on its measured trend. Pure and deterministic: no AI touches these numbers.
 */
export function hireCost({ snapshot, history, plan: input }: { snapshot: Snapshot; history: readonly MonthHistory[]; plan: HirePlan }): HireCost {
  const p = plan.parse(input);
  const monthlyCostCents = hireMonthlyCostCents(p);
  const before = snapshot.runwayMonths;
  const after = runwayWithHire(snapshot.cashCents, snapshot.netBurnCents, monthlyCostCents, p.startMonth);

  const scenario = (hired: boolean) =>
    projectScenario({
      asOf: snapshot.asOf,
      cashCents: snapshot.cashCents,
      history,
      burn: snapshot,
      hires: hired ? [{ monthlyCostCents, startMonth: p.startMonth, count: 1 }] : [],
    }).defaultAlive;

  return {
    monthlyCostCents,
    runway: { beforeMonths: before, afterMonths: after, beforeDate: zeroCashDate(snapshot.asOf, before), afterDate: zeroCashDate(snapshot.asOf, after) },
    cost: runwayCost(before, after, p.startMonth),
    defaultAlive: { before: scenario(false), after: scenario(true) },
  };
}

/** Runway in months with an extra monthly cost from `startMonth` on, at today's net burn otherwise. */
function runwayWithHire(cashCents: Cents, netBurnCents: Cents, monthlyCostCents: Cents, startMonth: number): number {
  const before = runwayFrom(cashCents, netBurnCents);
  // Out of cash before the hire starts: nothing changes.
  if (before <= startMonth) return before;
  const cashAtStart = cashCents - netBurnCents * startMonth;
  const rest = runwayFrom(cashAtStart, netBurnCents + monthlyCostCents);
  return Number.isFinite(rest) ? startMonth + rest : Number.POSITIVE_INFINITY;
}

function runwayCost(before: number, after: number, startMonth: number): HireRunwayCost {
  if (!Number.isFinite(before)) return Number.isFinite(after) ? { kind: "starts_burning" } : { kind: "still_positive" };
  if (before <= 0) return { kind: "already_out" };
  if (before <= startMonth) return { kind: "after_runout" };
  const days = Math.max(0, Math.round((before - after) * AVG_DAYS_PER_MONTH));
  if (days > RUNWAY_COST_CAP_DAYS) return { kind: "over" };
  const months = Math.floor(days / AVG_DAYS_PER_MONTH);
  return { kind: "days", days, months, extraDays: days - Math.round(months * AVG_DAYS_PER_MONTH) };
}
