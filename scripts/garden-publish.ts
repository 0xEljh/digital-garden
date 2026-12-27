#!/usr/bin/env bun
import { isAbsolute } from "node:path";
import { MAX_REQUEST, publication, readLimited, Rejection, type Target } from "../lib/learning/protocol";
import type { Operation } from "../lib/learning/store";

// Install without arguments as the forced SSH command. Operator actions
// come only from local argv, never from SSH_ORIGINAL_COMMAND or the payload.
const root = process.env.GARDEN_LEARNING_ROOT;
const target = process.env.GARDEN_LEARNING_TARGET;
const args = process.argv.slice(2);
const locked = args[0] === "--locked";
if (locked) args.shift();
let size = 0;

async function request(profile: Target): Promise<Operation> {
  if (args.length === 1 && (args[0] === "init" || args[0] === "rebuild")) {
    return { operation: args[0] };
  }
  if (args.length === 2 && args[0] === "withdraw") return { operation: "withdraw", slug: args[1] };
  if (args.length || process.env.SSH_ORIGINAL_COMMAND) {
    throw new Rejection("invalid", "Send a publication on stdin without a command.");
  }
  const timer = setTimeout(() => process.stdin.destroy(new Error("timeout")), 10_000);
  try {
    const source = await readLimited(process.stdin, MAX_REQUEST);
    size = Buffer.byteLength(source);
    return publication(JSON.parse(source), profile);
  } catch (err) {
    if (err instanceof Rejection) throw err;
    throw new Rejection("invalid", "Send one UTF-8 JSON request within ten seconds.");
  } finally {
    clearTimeout(timer);
  }
}

function report(reply: { result?: string; revision?: string; error?: string; message?: string }) {
  console.error(JSON.stringify({
    time: new Date().toISOString(), operation: args[0] ?? "publish",
    outcome: reply.error ?? reply.result, revision: reply.revision, bytes: size,
  }));
  console.log(JSON.stringify(reply));
  if (reply.error) process.exitCode = 1;
}

try {
  if (!root || !isAbsolute(root) || (target !== "public" && target !== "staging")) {
    throw new Rejection("configuration", "Set an absolute GARDEN_LEARNING_ROOT and GARDEN_LEARNING_TARGET.");
  }
  const op = await request(target);
  if (locked) {
    const { apply } = await import("../lib/learning/store");
    report(await apply(root, target, op));
  } else {
    // Read bounded input *before* taking the lock. flock -F execs the
    // writer, so the kernel releases the lock even on an interrupted write.
    const child = Bun.spawnSync({
      cmd: ["flock", "-w", "30", "-F", root, process.execPath, import.meta.path, "--locked", ...args],
      stdin: Buffer.from(JSON.stringify(op)), stdout: "pipe", stderr: "inherit",
    });
    if (!child.stdout.length) throw Error("No writer receipt.");
    process.stdout.write(child.stdout);
    process.exitCode = child.exitCode || (child.success ? 0 : 1);
  }
} catch (error) {
  report(error instanceof Rejection
    ? { error: error.code, message: error.message, revision: error.revision }
    : { error: "unknown", message: "Outcome uncertain. Check the host and retry the same request." });
}
