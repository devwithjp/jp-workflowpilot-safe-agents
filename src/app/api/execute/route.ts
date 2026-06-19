import { NextResponse } from "next/server";
import type { Plan, SafetySettings } from "@/lib/types";
import { execute } from "@/lib/executor";
import { ALL_TOOLS } from "@/lib/tools";

export const runtime = "nodejs";

// POST /api/execute — body: { plan: Plan, settings: SafetySettings }
// Runs ONLY approved steps; blocks disallowed tools (policy violation); never auto-retries.
export async function POST(req: Request) {
  let body: { plan?: Plan; settings?: Partial<SafetySettings> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body.plan || !Array.isArray(body.plan.steps)) {
    return NextResponse.json({ error: "A plan with steps is required" }, { status: 400 });
  }
  const settings: SafetySettings = {
    allowedTools: body.settings?.allowedTools ?? ALL_TOOLS,
    dryRun: body.settings?.dryRun ?? true,
    simulateFailure: body.settings?.simulateFailure ?? false,
  };
  try {
    const result = execute(body.plan, settings);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Execution failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
