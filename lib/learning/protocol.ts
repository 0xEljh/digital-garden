import type { Readable } from "node:stream";

export const FORMAT = 1;
export const MAX_MARKDOWN = 64 * 1024;
// JSON escapes a single control character as up to six ASCII bytes.
export const MAX_REQUEST = MAX_MARKDOWN * 6 + 1024;
export const MAX_PAGE = 8 * 1024 * 1024;
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const REVISION = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export type Target = "staging" | "public";
export type Publication = {
  operation: "publish";
  format: typeof FORMAT;
  target: Target;
  markdown: string;
  replace?: string;
};
export type Receipt = {
  result: "created" | "replaced" | "unchanged";
  slug: string;
  revision: string;
};

// Only these diagnostics may cross the SSH boundary. Never print the raw
// request, a thrown parser exception or an unexpected response from SSH.
export class Rejection extends Error {
  constructor(readonly code: string, message: string, readonly revision?: string) {
    super(message);
  }
}

export function publication(input: unknown, target: Target): Publication {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Rejection("invalid", "Supply a publication object.");
  }
  const data = input as Record<string, unknown>;
  if (data.format !== FORMAT || data.operation !== "publish" || data.target !== target ||
      Object.keys(data).some(key => !["operation", "format", "target", "markdown", "replace"].includes(key))) {
    throw new Rejection("invalid", "Check operation, format, target and publication fields.");
  }
  if (typeof data.markdown !== "string" || Buffer.byteLength(data.markdown) > MAX_MARKDOWN ||
      !data.markdown.isWellFormed()) {
    throw new Rejection("invalid", "Supply at most 64 KiB of UTF-8 Markdown.");
  }
  const replace = data.replace;
  if (replace !== undefined && (typeof replace !== "string" || !REVISION.test(replace))) {
    throw new Rejection("invalid", "Use the full revision from the last verified receipt.");
  }
  return { operation: "publish", format: FORMAT, target, markdown: data.markdown, replace };
}

export function decodeUtf8(bytes: Uint8Array) {
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

export async function readLimited(stream: Readable, limit: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > limit) throw new Rejection("invalid", `Input exceeds ${limit} bytes.`);
    chunks.push(chunk);
  }
  try {
    return decodeUtf8(Buffer.concat(chunks));
  } catch {
    throw new Rejection("invalid", "Supply UTF-8 input.");
  }
}
