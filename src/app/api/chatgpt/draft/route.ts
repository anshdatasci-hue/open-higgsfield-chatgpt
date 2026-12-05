import { NextResponse } from "next/server";
import { BridgeAuthError, requireBridgeAuth } from "@/generation/bridge-auth";
import { makeProposal } from "@/generation/bridge";

export async function POST(request: Request) {
  try {
    requireBridgeAuth(request);
    const result = makeProposal(await request.json());
    return NextResponse.json({ ...result.proposal, proposalToken: result.token });
  } catch (error) {
    return NextResponse.json({ error: error instanceof BridgeAuthError ? error.message : error instanceof Error ? error.message : "Invalid request" }, { status: error instanceof BridgeAuthError ? 401 : 400 });
  }
}

