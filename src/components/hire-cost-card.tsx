"use client";

import { useId, useMemo, useState } from "react";
import type { MonthHistory } from "@/lib/finance/history";
import { DEFAULT_OVERHEAD_PCT, hireCost, MAX_HIRE_START_MONTH } from "@/lib/finance/hiring";
import type { Snapshot } from "@/lib/finance/runway";
import { describeHireRunwayCost, formatDate } from "@/lib/format";
import { formatDollars, parseDollarsToCents } from "@/lib/money";

/** A salary above this ($10M a month) is a typo, not a hire. */
const MAX_SALARY_CENTS = 10_000_000_00;
const START_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 9, 12, 18, MAX_HIRE_START_MONTH];
const startLabel = (m: number) => (m === 0 ? "Now" : `In ${m} month${m === 1 ? "" : "s"}`);
const months = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : "no end");

/** The run-out date without the hire, for comparison, or why there's nothing to compare. */
function beforeNote(r: ReturnType<typeof hireCost>): string {
  if (r.cost.kind === "after_runout" || r.cost.kind === "already_out") return "The same as without the hire: they'd start after the cash is gone.";
  if (!Number.isFinite(r.runway.beforeMonths)) return "Today it doesn't run out.";
  if (!r.runway.beforeDate) return "Today it's over a century away.";
  return `Instead of ${formatDate(r.runway.beforeDate)}: ${months(r.runway.afterMonths)} months, not ${months(r.runway.beforeMonths)}.`;
}

/**
 * "What does this hire cost us?": a role, a salary and a start date, priced in runway at today's
 * burn (as the headline runway counts it), with the new run-out date and whether the company is
 * still default alive. All the maths runs here in the page, deterministically.
 */
export function HireCostCard({ snapshot, history }: { snapshot: Snapshot; history: MonthHistory[] }) {
  const id = useId();
  const [role, setRole] = useState("");
  const [salary, setSalary] = useState("10,000");
  const [overhead, setOverhead] = useState(String(DEFAULT_OVERHEAD_PCT));
  const [start, setStart] = useState(1);

  const salaryCents = parseDollarsToCents(salary);
  const salaryOk = salaryCents !== null && salaryCents > 0 && salaryCents <= MAX_SALARY_CENTS;
  // "20" or "20%".
  const overheadText = overhead.trim().replace(/\s*%$/, "");
  const overheadPct = /^\d{1,3}$/.test(overheadText) ? Number(overheadText) : NaN;
  const overheadOk = Number.isInteger(overheadPct) && overheadPct >= 0 && overheadPct <= 100;

  const result = useMemo(
    () => (salaryOk && overheadOk ? hireCost({ snapshot, history, plan: { monthlySalaryCents: salaryCents!, overheadPct, startMonth: start } }) : null),
    [salaryOk, overheadOk, snapshot, history, salaryCents, overheadPct, start],
  );
  const who = role.trim() || "This hire";
  const field = "mt-1 w-full rounded-lg border border-line bg-panel px-3 py-1.5 text-sm focus-visible:border-brand";

  return (
    <section aria-labelledby={`${id}-title`} className="mb-6 rounded-xl border border-line bg-panel">
      <div className="border-b border-line px-5 py-3">
        <h2 id={`${id}-title`} className="font-semibold">
          Hiring planner
        </h2>
        <p className="text-xs text-muted">What a hire costs in runway at today&apos;s burn, the new date your cash runs out, and whether you&apos;re still default alive.</p>
      </div>
      <form className="grid gap-3 px-5 pt-4 text-sm sm:grid-cols-4" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={`${id}-role`} className="block">
          <span className="text-xs font-medium">Role (optional)</span>
          <input id={`${id}-role`} value={role} maxLength={60} placeholder="e.g. Senior engineer" onChange={(e) => setRole(e.target.value)} className={field} />
        </label>
        <label htmlFor={`${id}-salary`} className="block">
          <span className="text-xs font-medium">Monthly salary ($)</span>
          <input
            id={`${id}-salary`}
            inputMode="decimal"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            aria-invalid={!salaryOk || undefined}
            aria-describedby={!salaryOk ? `${id}-salary-error` : undefined}
            className={`${field} tabular`}
          />
        </label>
        <label htmlFor={`${id}-overhead`} className="block">
          <span className="text-xs font-medium">Taxes and benefits (% of salary)</span>
          <input
            id={`${id}-overhead`}
            inputMode="numeric"
            value={overhead}
            onChange={(e) => setOverhead(e.target.value)}
            aria-invalid={!overheadOk || undefined}
            aria-describedby={!overheadOk ? `${id}-overhead-error` : undefined}
            className={`${field} tabular`}
          />
        </label>
        <label htmlFor={`${id}-start`} className="block">
          <span className="text-xs font-medium">Starts</span>
          <select id={`${id}-start`} value={start} onChange={(e) => setStart(Number(e.target.value))} className={field}>
            {START_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {startLabel(m)}
              </option>
            ))}
          </select>
        </label>
      </form>
      <div className="px-5 pb-4 pt-3 text-sm">
        {/* Only the errors are announced: the results change with every keystroke. */}
        <div role="status" aria-live="polite">
          {!salaryOk && (
            <p id={`${id}-salary-error`} className="text-warn">
              Enter the monthly salary in dollars, like 12,500.
            </p>
          )}
          {!overheadOk && (
            <p id={`${id}-overhead-error`} className="text-warn">
              Enter taxes and benefits as a whole percentage from 0 to 100.
            </p>
          )}
        </div>
        {result && (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Runway it costs</dt>
              <dd className="mt-0.5 font-semibold">{describeHireRunwayCost(result.cost)}</dd>
              <dd className="min-w-0 text-xs text-muted [overflow-wrap:anywhere]">
                {who} costs {formatDollars(result.monthlyCostCents)}/month all in.
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Cash runs out</dt>
              <dd className="mt-0.5 font-semibold tabular">
                {result.runway.afterDate ? formatDate(result.runway.afterDate) : Number.isFinite(result.runway.afterMonths) ? "Over a century away" : "Doesn't, at today's burn"}
              </dd>
              <dd className="text-xs text-muted">{beforeNote(result)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Default alive</dt>
              <dd className={`mt-0.5 font-semibold ${result.defaultAlive.after ? "text-brand" : "text-warn"}`}>
                {result.defaultAlive.after ? (result.defaultAlive.before ? "Still yes" : "Yes, with this hire") : result.defaultAlive.before ? "Not any more" : "No, with or without"}
              </dd>
              <dd className="text-xs text-muted">Reaching profit before the cash runs out, on your revenue trend.</dd>
            </div>
          </dl>
        )}
      </div>
    </section>
  );
}
