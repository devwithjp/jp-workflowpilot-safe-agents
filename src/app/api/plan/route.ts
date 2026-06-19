import { NextResponse } from "next/server";
import { mockPlan, livePlan, livePlannerAvailable } from "@/lib/planner";

export const runtime = "nodejs";

// POST /api/plan — body: { goal: string, mode?: "mock"|"live" }
export async function POST(req: Request) {
  let body: { goal?: string; mode?: "mock" | "live" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const goal = body.goal?.trim();
  if (!goal) {
    return NextResponse.json({ error: "A goal is required" }, { status: 400 });
  }
  try {
    const plan =
      body.mode === "live" && livePlannerAvailable() ? await livePlan(goal.slice(0, 500)) : mockPlan(goal.slice(0, 500));
    return NextResponse.json({ plan });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Planning failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
