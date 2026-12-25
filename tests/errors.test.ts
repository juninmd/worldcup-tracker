import { afterEach, expect, test } from "bun:test";
import { requireTelegram } from "../src/config.ts";
import { recordOperationalEvent } from "../src/db.ts";
import { describeFailure, ExpectedError } from "../src/errors.ts";
import { getJson } from "../src/sportsdb.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const offline = (error: Error) => { globalThis.fetch = (() => Promise.reject(error)) as unknown as typeof fetch; };

test("an expected failure is told in one line, a bug keeps its stack", () => {
  expect(describeFailure(new ExpectedError("sem rede"))).toBe("erro: sem rede");
  const bug = new TypeError("x is undefined");
  expect(describeFailure(bug)).toBe(bug);
});

test("a FIFA API out of reach says so, with the host and the cause kept", async () => {
  offline(new Error("Unable to connect"));
  const path = `teste:/${crypto.randomUUID()}`; // no run ever cached it
  const err = await getJson(path, "https://api.fifa.com/api/v3/teste").then(() => null, (e: Error) => e);
  expect(err).toBeInstanceOf(ExpectedError);
  expect(err?.message).toContain("api.fifa.com");
  expect((err?.cause as Error).message).toBe("Unable to connect");
  // data/wc.db outlives the run: five errors in a row would raise the outage alert of operations.test.ts
  recordOperationalEvent({ subsystem: "fifa", operation: path, outcome: "ok", latencyMs: 0 });
});

test("a missing Telegram setting is an expected failure", () => {
  expect(() => requireTelegram({} as NodeJS.ProcessEnv)).toThrow(ExpectedError);
});
