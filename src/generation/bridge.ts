import { createHmac, timingSafeEqual } from "node:crypto";

import { getModel, parseSettings } from "./catalog";
import type { GenerationPlane } from "./catalog/types";
import { createPlatformClient } from "./platform";
import { toPlatform } from "./to-platform";

const TOKEN_TTL_SECONDS = 10 * 60;

export type BridgeProposal = {
  proposalId: string;
  model: string;
  label: string;
  surface: string;
  prompt: string;
  settings: Record<string, unknown>;
  media: GenerationPlane["media"];
  platformPath: string;
  platformBody: Record<string, unknown>;
  approvalRequired: true;
  expiresAt: string;
};

export function normalizePlane(input: unknown): GenerationPlane {
  if (!isObject(input)) throw new Error("Invalid generation plane");
  const model = input.model;
  const prompt = input.prompt;
  if (typeof model !== "string" || !model || !isObject(prompt) || typeof prompt.text !== "string") {
    throw new Error("model and prompt.text are required");
  }
  const media = isObject(input.media) ? input.media : {};
  const settings = isObject(input.settings) ? input.settings : {};
  const entry = getModel(model);
  return { model: entry.id, prompt: { text: prompt.text.trim() }, media: media as GenerationPlane["media"], settings: parseSettings(entry, settings) };
}

export function makeProposal(input: unknown): { proposal: BridgeProposal; token: string } {
  const plane = normalizePlane(input);
  const mapped = toPlatform(plane);
  const now = Math.floor(Date.now() / 1000);
  const payload = { kind: "proposal", iat: now, exp: now + TOKEN_TTL_SECONDS, plane };
  const token = sign(payload);
  const model = getModel(plane.model);
  return {
    token,
    proposal: {
      proposalId: token.slice(0, 16), label: model.label, model: model.id, surface: model.surface,
      prompt: plane.prompt.text, settings: plane.settings, media: plane.media,
      platformPath: mapped.path, platformBody: mapped.body, approvalRequired: true,
      expiresAt: new Date((now + TOKEN_TTL_SECONDS) * 1000).toISOString(),
    },
  };
}

export function approveProposal(token: string) {
  const payload = verify<{ kind: string; iat: number; exp: number; plane: GenerationPlane }>(token);
  if (payload.kind !== "proposal") throw new Error("Invalid proposal");
  return { approvalToken: sign({ kind: "approval", iat: Math.floor(Date.now() / 1000), exp: payload.exp, plane: payload.plane }) };
}

export async function renderApproved(token: string) {
  const payload = verify<{ kind: string; exp: number; plane: GenerationPlane }>(token);
  if (payload.kind !== "approval") throw new Error("Approval required");
  const apiKey = process.env.HF_API_KEY;
  const baseUrl = process.env.HF_API_BASE_URL;
  if (!apiKey || !baseUrl) throw new Error("HF_API_KEY and HF_API_BASE_URL are required for the bridge");
  const { path, body } = toPlatform(normalizePlane(payload.plane));
  return createPlatformClient({ apiKey, baseUrl }).submit(path, body);
}

export async function getApprovedStatus(requestId: string) {
  const apiKey = process.env.HF_API_KEY;
  const baseUrl = process.env.HF_API_BASE_URL;
  if (!apiKey || !baseUrl) throw new Error("HF_API_KEY and HF_API_BASE_URL are required for the bridge");
  return createPlatformClient({ apiKey, baseUrl }).status(requestId);
}

function sign(payload: unknown): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}

function verify<T>(token: string): T & { exp: number } {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Error("Invalid approval token");
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new Error("Invalid approval token");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
  if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("Approval token expired");
  return payload as T & { exp: number };
}

function secret(): string {
  const value = process.env.CHATGPT_APPROVAL_SECRET;
  if (!value || value.length < 32) throw new Error("CHATGPT_APPROVAL_SECRET must be at least 32 characters");
  return value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

