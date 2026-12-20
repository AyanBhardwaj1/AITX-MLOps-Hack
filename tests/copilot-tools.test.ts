import { describe, expect, it, vi } from "vitest";
import { analyze } from "@/lib/pipeline";
import { generateDemoCompany } from "@/lib/seed/demo-company";
import { getRecurringRunwayCost } from "@/lib/agent/tools";

vi.mock("server-only", () => ({}));
const { createCopilot } = await import("@/lib/server/copilot");

const demo = generateDemoCompany();
const a = analyze({ accounts: demo.accounts, transactions: demo.transactions, asOf: demo.asOf });

describe("Copilot's runway-cost tool", () => {
  const rows = getRecurringRunwayCost(a);

  it("gives the model words to quote, never the five-year cap as if it were the gain", () => {
    const payroll = rows.find((r) => r.vendorName === "Gusto Payroll")!;
    expect(payroll.runwayCostText).toBe("over 5 years");
    expect(JSON.stringify(payroll)).not.toContain("1826");
  });

  it("describes exactly the fields it returns", () => {
    const agent = createCopilot(a, async () => ({ id: "x", status: "draft" })) as unknown as { tools: Record<string, { description: string }> };
    const description = agent.tools.get_recurring_runway_cost!.description;
    for (const key of Object.keys(rows[0]!)) expect(description).toContain(key);
    expect(description).not.toContain("runwayDays");
  });
});

describe("get_hire_cost", () => {
  it("prices a hire on the demo company with the same numbers the planner shows", async () => {
    const { getHireCost } = await import("@/lib/agent/tools");
    const { hireCost } = await import("@/lib/finance/hiring");
    const { monthlyHistory } = await import("@/lib/finance/history");
    const plan = { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 1 };
    const out = getHireCost(a, plan);
    const direct = hireCost({ snapshot: a.snapshot, history: monthlyHistory(a.txns, a.asOf, 12), plan });
    expect(out.monthlyCostCents).toBe(12_000_00);
    expect(out.runwayCost).toEqual(direct.cost);
    expect(out.runwayCostText).toMatch(/^\d+ (months?|days?)/);
    expect(out.defaultAlive).toEqual(direct.defaultAlive);
    expect(out.zeroCashDateBefore).toBe(direct.runway.beforeDate);
    expect(out.zeroCashDateAfter).toBe(direct.runway.afterDate);
    // Months to one decimal, as the dashboard rounds them; never NaN or Infinity in the JSON.
    expect(JSON.stringify(out)).not.toMatch(/NaN|Infinity/);
  });
});

describe("get_fundraise_timeline", () => {
  it("gives the demo's start-by date and amount from the same maths as the card, with defaults", async () => {
    const { getFundraiseTimeline } = await import("@/lib/agent/tools");
    const { fundraiseTimeline } = await import("@/lib/finance/fundraise");
    const out = getFundraiseTimeline(a, {});
    const direct = fundraiseTimeline(a.snapshot, { raiseMonths: 6, bufferMonths: 3, targetMonths: 24 });
    expect(out.status).toBe(direct.status);
    expect(out.startByDate).toBe(direct.startByDate);
    expect(out.raiseCents).toBe(direct.raiseCents);
    expect(out.assumptions).toEqual({ raiseMonths: 6, bufferMonths: 3, targetMonths: 24 });
    expect(JSON.stringify(out)).not.toMatch(/NaN|Infinity/);
  });
});

describe("get_hire_cost defaults", () => {
  it("starts the hire next month by default, like the planner card and the suggested question", async () => {
    const { getHireCost } = await import("@/lib/agent/tools");
    expect(getHireCost(a, { monthlySalaryCents: 10_000_00 })).toEqual(getHireCost(a, { monthlySalaryCents: 10_000_00, overheadPct: 20, startMonth: 1 }));
    expect(() => getHireCost(a, { monthlySalaryCents: 0 })).toThrow();
  });
});
