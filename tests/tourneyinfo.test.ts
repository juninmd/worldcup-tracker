import { expect, test } from "bun:test";
import { fmtTournamentInfo } from "../src/tourneyinfo.ts";

const info = { name: "Copa", startDate: "2026-06-11T00:00:00Z", endDate: "2026-07-19T00:00:00Z", mascotUrl: null, matchBallUrl: null, posterUrl: null };
const at = (iso: string) => fmtTournamentInfo(info, new Date(iso));

test("fmtTournamentInfo: counts down to the final and says when it is today", () => {
  expect(at("2026-07-17T10:00:00Z")).toContain("⏳ 2 dias até a final");
  expect(at("2026-07-18T23:00:00Z")).toContain("⏳ 1 dia até a final");
  expect(at("2026-07-19T21:00:00Z")).toContain("⏳ A final é hoje");
});

test("fmtTournamentInfo: after the final it stops counting and points to the next Cup", () => {
  const out = at("2026-12-24T12:00:00Z");
  expect(out).toContain("🏁 Encerrada há 158 dias");
  expect(out).toContain("Copa do Mundo 2030");
  expect(out).not.toContain("até a final");
});

test("fmtTournamentInfo: no date in the feed, no countdown", () => {
  const out = fmtTournamentInfo({ ...info, endDate: null });
  expect(out).not.toContain("⏳");
  expect(out).not.toContain("🏁");
});
