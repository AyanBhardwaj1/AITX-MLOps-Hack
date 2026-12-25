"use client";

import { useId, useMemo, useState } from "react";
import { DEFAULT_BUFFER_MONTHS, DEFAULT_RAISE_MONTHS, DEFAULT_TARGET_MONTHS, fundraiseAssumptions, fundraiseTimeline, startWhen } from "@/lib/finance/fundraise";
import type { Snapshot } from "@/lib/finance/runway";
import { formatDate } from "@/lib/format";
import { formatDollars } from "@/lib/money";

const FIELDS = [
  { key: "raiseMonths", label: "A round takes (months)", min: 1, max: 18 },
  { key: "bufferMonths", label: "Runway left when it closes (months)", min: 0, max: 12 },
  { key: "targetMonths", label: "Raise for (months of runway)", min: 6, max: 60 },
] as const;
type Key = (typeof FIELDS)[number]["key"];

/**
 * "When do we need to start raising?": the start-by date worked back from the run-out date at
 * today's burn, and roughly how much to raise. Deterministic, computed here in the page.
 */
export function FundraiseCard({ snapshot }: { snapshot: Snapshot }) {
  const id = useId();
  const [values, setValues] = useState<Record<Key, string>>({
    raiseMonths: String(DEFAULT_RAISE_MONTHS),
    bufferMonths: String(DEFAULT_BUFFER_MONTHS),
    targetMonths: String(DEFAULT_TARGET_MONTHS),
  });
  const parsed = fundraiseAssumptions.safeParse(Object.fromEntries(FIELDS.map((f) => [f.key, /^\d{1,2}$/.test(values[f.key].trim()) ? Number(values[f.key].trim()) : NaN])));
  const bad = new Set(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
  const t = useMemo(() => (parsed.success ? fundraiseTimeline(snapshot, parsed.data) : null), [parsed.success, parsed.data, snapshot]);
  const date = (d: string | null) => (d ? formatDate(d) : "—");
  const field = "mt-1 w-full rounded-lg border border-line bg-panel px-3 py-1.5 text-sm tabular focus-visible:border-brand";

  return (
    <section aria-labelledby={`${id}-title`} className="mb-6 rounded-xl border border-line bg-panel">
      <div className="border-b border-line px-5 py-3">
        <h2 id={`${id}-title`} className="font-semibold">
          Fundraising timeline
        </h2>
        <p className="text-xs text-muted">When to start raising so the money lands before the cash runs out, worked back from today&apos;s burn, and roughly how much to raise.</p>
      </div>
      <form className="grid gap-3 px-5 pt-4 text-sm sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
        {FIELDS.map((f) => (
          <label key={f.key} htmlFor={`${id}-${f.key}`} className="block">
            <span className="text-xs font-medium">{f.label}</span>
            <input
              id={`${id}-${f.key}`}
              inputMode="numeric"
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              aria-invalid={bad.has(f.key) || undefined}
              aria-describedby={bad.has(f.key) ? `${id}-${f.key}-error` : undefined}
              className={field}
            />
            {/* Announced when it appears: the result empties while this is wrong. */}
            <span id={`${id}-${f.key}-error`} role="status" className="mt-1 block text-xs text-warn empty:sr-only">
              {bad.has(f.key) ? `A whole number from ${f.min} to ${f.max}.` : ""}
            </span>
          </label>
        ))}
      </form>
      <div className="px-5 pb-4 pt-3 text-sm">
        {t?.status === "not_needed" && <p>You&apos;re cash-flow positive at today&apos;s burn: no run-out date forces a raise.</p>}
        {t?.status === "far_off" && <p>At today&apos;s burn the cash lasts more than five years: no raise to plan for survival.</p>}
        {t && t.status !== "not_needed" && t.status !== "far_off" && (
          <>
            <p className={t.status === "on_track" ? "" : "font-medium text-warn"}>
              {t.status === "on_track" && (
                <>
                  Start raising by <span className="font-semibold">{date(t.startByDate)}</span>, {startWhen(t.monthsUntilStart!)}.
                </>
              )}
              {t.status === "start_now" && <>Start raising now: the start-by date ({date(t.startByDate)}) has passed, but a round started today can still close in time.</>}
              {t.status === "too_late" && <>A typical round won&apos;t close before the cash runs out. Cut burn now, and look at a bridge from existing investors.</>}
              {t.status === "already_out" && <>The cash has already run out at today&apos;s burn. Cut burn now and talk to existing investors about a bridge.</>}
            </p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">Cash runs out</dt>
                <dd className="mt-0.5 font-semibold tabular">{date(t.runOutDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Round closes</dt>
                <dd className="mt-0.5 font-semibold tabular">{date(t.closeByDate)}</dd>
                {(t.status === "too_late" || t.status === "already_out") && (
                  <dd className="text-xs text-muted">Started today: {t.closeByDate === t.runOutDate ? "the day" : "after"} the cash runs out.</dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-muted">Raise about</dt>
                <dd className="mt-0.5 font-semibold tabular">{t.raiseCents === null ? "—" : formatDollars(t.raiseCents)}</dd>
                <dd className="text-xs text-muted">
                  For {parsed.success ? parsed.data.targetMonths : DEFAULT_TARGET_MONTHS} months of runway at today&apos;s burn
                  {t.status === "too_late" || t.status === "already_out" ? ", after what's owed until it closes" : ""}.
                </dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
