import { NextResponse } from "next/server";
import { BridgeAuthError, requireBridgeAuth } from "@/generation/bridge-auth";
import { renderApproved } from "@/generation/bridge";

export async function POST(request: Request) {
  try {
    requireBridgeAuth(request);
    const body = await request.json() as { approvalToken?: unknown };
    if (typeof body.approvalToken !== "string") throw new Error("approvalToken is required");
    return NextResponse.json(await renderApproved(body.approvalToken));
  } catch (error) {
    return NextResponse.json({ error: error instanceof BridgeAuthError ? error.message : error instanceof Error ? error.message : "Render failed" }, { status: error instanceof BridgeAuthError ? 401 : 400 });
  }
}

