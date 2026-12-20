import { z } from "zod";
import { addDays, AVG_DAYS_PER_MONTH } from "../dates";
import type { Cents, IsoDate } from "../types";
import type { Snapshot } from "./runway";

/** First meeting to money in the bank, for a typical seed or Series A round. */
export const DEFAULT_RAISE_MONTHS = 6;
/** Runway still left when the round closes, so a slow close isn't fatal. */
export const DEFAULT_BUFFER_MONTHS = 3;
/** Runway the round should buy, at today's burn. */
export const DEFAULT_TARGET_MONTHS = 24;
/** More runway than this and there's no raise to plan for survival (and no sensible date to give). */
export const FAR_OFF_MONTHS = 60;
/** The amount to raise is rounded up to this: a round is never priced to the dollar. */
const RAISE_ROUNDING_CENTS = 10_000_00;

export const fundraiseAssumptions = z.object({
  raiseMonths: z.number().int().min(1).max(18).default(DEFAULT_RAISE_MONTHS),
  bufferMonths: z.number().int().min(0).max(12).default(DEFAULT_BUFFER_MONTHS),
  targetMonths: z.number().int().min(6).max(60).default(DEFAULT_TARGET_MONTHS),
});
export type FundraiseAssumptions = z.input<typeof fundraiseAssumptions>;

export type FundraiseStatus =
  /** Cash-flow positive: no run-out date to raise against. */
  | "not_needed"
  /** More than five years of runway at today's burn: no raise to plan for survival. */
  | "far_off"
  /** The cash has already run out at today's burn (an overdraft counted in). */
  | "already_out"
  /** The start-by date is still ahead. */
  | "on_track"
  /** Past the start-by date, but a round started today still closes before the cash runs out. */
  | "start_now"
  /** The cash runs out before a round started today would typically close. */
  | "too_late";

export interface FundraiseTimeline {
  status: FundraiseStatus;
  /** When the cash runs out at today's burn. */
  runOutDate: IsoDate | null;
  /** Start raising by: the run-out date less the raise and the buffer. */
  startByDate: IsoDate | null;
  /** When the round closes: on schedule, or a round's length from today if the start date has passed. */
  closeByDate: IsoDate | null;
  /** Months from today to the start-by date; negative when it has passed. */
  monthsUntilStart: number | null;
  /** What to raise to have `targetMonths` of runway when it closes, at today's burn, rounded up to $10,000. */
  raiseCents: Cents | null;
}

/**
 * When to start raising and roughly how much, worked back from the run-out date at today's burn
 * (the headline runway). Pure and deterministic: no AI touches these numbers.
 */
export function fundraiseTimeline(snapshot: Snapshot, input: FundraiseAssumptions = {}): FundraiseTimeline {
  const a = fundraiseAssumptions.parse(input);
  const runway = snapshot.runwayMonths;
  const none = { runOutDate: null, startByDate: null, closeByDate: null, monthsUntilStart: null, raiseCents: null };
  if (!Number.isFinite(runway)) return { status: "not_needed", ...none };
  // Decades of runway (a company near break-even): no deadline, and dates that far out overflow.
  if (runway > FAR_OFF_MONTHS) return { status: "far_off", ...none };
  const at = (months: number) => addDays(snapshot.asOf, months * AVG_DAYS_PER_MONTH);
  const monthsUntilStart = runway - a.raiseMonths - a.bufferMonths;
  // On schedule the round closes with the buffer left; started late, it closes a round's length from today.
  const closeMonths = Math.max(0, monthsUntilStart) + a.raiseMonths;
  const startByDate = at(monthsUntilStart);
  // A start-by date that rounds to today (or later) is still on track, never "passed".
  const status: FundraiseStatus =
    startByDate >= snapshot.asOf ? "on_track" : runway <= 0 ? "already_out" : runway > a.raiseMonths ? "start_now" : "too_late";
  // Negative when the round closes after the cash is gone (or there's an overdraft): that's owed first.
  const cashAtCloseCents = snapshot.cashCents - snapshot.netBurnCents * closeMonths;
  const neededCents = a.targetMonths * snapshot.netBurnCents - cashAtCloseCents;
  return {
    status,
    runOutDate: at(runway),
    startByDate,
    closeByDate: at(closeMonths),
    monthsUntilStart,
    raiseCents: Math.max(0, Math.ceil(Math.round(neededCents) / RAISE_ROUNDING_CENTS) * RAISE_ROUNDING_CENTS),
  };
}

/** "today", "in about 15 days", "about 3.2 months from now": when the start-by date is, from now. */
export function startWhen(monthsUntilStart: number): string {
  if (monthsUntilStart >= 1) {
    const shown = monthsUntilStart.toFixed(1);
    return shown === "1.0" ? "about 1 month from now" : `about ${shown} months from now`;
  }
  const days = Math.round(monthsUntilStart * AVG_DAYS_PER_MONTH);
  return days <= 0 ? "today" : `in about ${days} day${days === 1 ? "" : "s"}`;
}
