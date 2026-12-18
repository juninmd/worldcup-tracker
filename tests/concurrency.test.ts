import { expect, test } from "bun:test";
import { mapConcurrent } from "../src/concurrency.ts";

test("mapConcurrent: preserves input order", async () => {
  const result = await mapConcurrent([3, 1, 2], 2, async (n) => {
    await Bun.sleep(n * 5);
    return n * 10;
  });
  expect(result).toEqual([30, 10, 20]);
});

test("mapConcurrent: never exceeds the concurrency limit", async () => {
  let active = 0, peak = 0;
  await mapConcurrent(Array.from({ length: 20 }, (_, i) => i), 4, async () => {
    active++;
    peak = Math.max(peak, active);
    await Bun.sleep(3);
    active--;
    return true;
  });
  expect(peak).toBeLessThanOrEqual(4);
  expect(peak).toBeGreaterThan(1);
});

test("mapConcurrent: handles empty input and propagates failures", async () => {
  expect(await mapConcurrent([], 3, async (x) => x)).toEqual([]);
  await expect(mapConcurrent([1, 2], 2, async (n) => {
    if (n === 2) throw new Error("boom");
    return n;
  })).rejects.toThrow("boom");
});
