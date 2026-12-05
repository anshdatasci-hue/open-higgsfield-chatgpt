import { NextResponse } from "next/server";
import { BridgeAuthError, requireBridgeAuth } from "@/generation/bridge-auth";
import { getApprovedStatus } from "@/generation/bridge";

export async function POST(request: Request) {
  try {
    requireBridgeAuth(request);
    const body = await request.json() as { requestId?: unknown };
    if (typeof body.requestId !== "string" || !body.requestId) throw new Error("requestId is required");
    return NextResponse.json(await getApprovedStatus(body.requestId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof BridgeAuthError ? error.message : error instanceof Error ? error.message : "Status failed" }, { status: error instanceof BridgeAuthError ? 401 : 400 });
  }
}

