export function requireBridgeAuth(request: Request): void {
  const expected = process.env.CHATGPT_BRIDGE_TOKEN;
  if (!expected) throw new Error("CHATGPT_BRIDGE_TOKEN is not configured");
  const actual = request.headers.get("authorization");
  if (actual !== `Bearer ${expected}`) throw new BridgeAuthError();
}

export class BridgeAuthError extends Error {
  constructor() { super("Unauthorized"); this.name = "BridgeAuthError"; }
}

