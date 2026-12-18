import { expect, test } from "bun:test";

// Usage errors must fail the process so scripts and CI notice a bad invocation.
test("cli: missing arguments print usage and exit non-zero", () => {
  const res = Bun.spawnSync([process.execPath, "run", "src/cli.ts", "h2h"], { stderr: "pipe", stdout: "pipe" });
  expect(res.stderr.toString()).toContain("usage: h2h");
  expect(res.exitCode).toBe(1);
});

test("cli: help prints commands without touching the network", () => {
  const res = Bun.spawnSync([process.execPath, "run", "src/cli.ts", "--help"], { stderr: "pipe", stdout: "pipe" });
  expect(res.exitCode).toBe(0);
  expect(res.stdout.toString()).toContain("commands:");
});

test("cli: unknown command fails non-zero and prints usage", () => {
  const res = Bun.spawnSync([process.execPath, "run", "src/cli.ts", "does-not-exist"], { stderr: "pipe", stdout: "pipe" });
  expect(res.exitCode).toBe(1);
  expect(res.stderr.toString()).toContain("unknown command: does-not-exist");
  expect(res.stderr.toString()).toContain("commands:");
});

test("cli: details and analysis require a query", () => {
  for (const [cmd, usage] of [["details", "usage: details"], ["analysis", "usage: analysis"]] as const) {
    const res = Bun.spawnSync([process.execPath, "run", "src/cli.ts", cmd], { stderr: "pipe", stdout: "pipe" });
    expect(res.exitCode).toBe(1);
    expect(res.stderr.toString()).toContain(usage);
  }
});

test("cli: news and table reject unknown topic/league before fetching", () => {
  const news = Bun.spawnSync([process.execPath, "run", "src/cli.ts", "news", "bogus"], { stderr: "pipe", stdout: "pipe" });
  expect(news.exitCode).toBe(1);
  expect(news.stderr.toString()).toContain("unknown news topic");
  const table = Bun.spawnSync([process.execPath, "run", "src/cli.ts", "table", "bogus"], { stderr: "pipe", stdout: "pipe" });
  expect(table.exitCode).toBe(1);
  expect(table.stderr.toString()).toContain("unknown league");
});
