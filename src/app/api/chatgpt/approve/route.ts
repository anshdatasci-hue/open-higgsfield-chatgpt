import { NextResponse } from "next/server";
import { BridgeAuthError, requireBridgeAuth } from "@/generation/bridge-auth";
import { approveProposal } from "@/generation/bridge";

export async function POST(request: Request) {
  try {
    requireBridgeAuth(request);
    const body = await request.json() as { proposalToken?: unknown };
    if (typeof body.proposalToken !== "string") throw new Error("proposalToken is required");
    return NextResponse.json(approveProposal(body.proposalToken));
  } catch (error) {
    return NextResponse.json({ error: error instanceof BridgeAuthError ? error.message : error instanceof Error ? error.message : "Invalid request" }, { status: error instanceof BridgeAuthError ? 401 : 400 });
  }
}

