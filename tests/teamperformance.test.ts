import { expect, test } from "bun:test";
import type { EvaluatedPrediction } from "../src/metrics.ts";
import {
  fmtPerformanceBoard,
  fmtTeamPerformance,
  teamPerformances,
  teamReport,
} from "../src/teamperformance.ts";

function row(
  home: string,
  away: string,
  probs: [number, number, number],
  actual: [number, number],
  predicted: [number, number] = [1, 1],
  stage = "First Stage",
): EvaluatedPrediction {
  return {
    eventId: `${home}-${away}`,
    stage,
    home,
    away,
    pHome: probs[0],
    pDraw: probs[1],
    pAway: probs[2],
    predictedHome: predicted[0],
    predictedAway: predicted[1],
    actualHome: actual[0],
    actualAway: actual[1],
  };
}

test("teamPerformances: expected points come from pre-match 1X2 probabilities", () => {
  const perf = teamPerformances([row("Brazil", "Mexico", [0.6, 0.25, 0.15], [2, 0])]);
  const brazil = perf.find((entry) => entry.team === "Brazil")!;
  const mexico = perf.find((entry) => entry.team === "Mexico")!;

  expect(brazil.matches).toBe(1);
  expect(brazil.wins).toBe(1);
  expect(brazil.points).toBe(3);
  expect(brazil.expectedPoints).toBeCloseTo(2.05, 3);
  expect(brazil.deltaPoints).toBeCloseTo(0.95, 3);
  expect(brazil.goalsFor).toBe(2);
  expect(brazil.goalsAgainst).toBe(0);
  expect(brazil.resultAccuracy).toBe(1);
  expect(brazil.brier).toBeCloseTo(0.245, 3);

  expect(mexico.losses).toBe(1);
  expect(mexico.points).toBe(0);
  expect(mexico.expectedPoints).toBeCloseTo(0.7, 3);
  expect(mexico.deltaPoints).toBeCloseTo(-0.7, 3);
  expect(mexico.goalsFor).toBe(0);
  expect(mexico.goalsAgainst).toBe(2);
  // Model outcome correctness is a property of the match, shared by both sides.
  expect(mexico.resultAccuracy).toBe(1);
});

test("teamPerformances: draw and wrong-favourite outcome", () => {
  const perf = teamPerformances([row("France", "Haiti", [0.7, 0.2, 0.1], [1, 1], [1, 0])]);
  const france = perf.find((entry) => entry.team === "France")!;
  expect(france.draws).toBe(1);
  expect(france.points).toBe(1);
  expect(france.expectedPoints).toBeCloseTo(2.3, 3);
  expect(france.deltaPoints).toBeCloseTo(-1.3, 3);
  // Most likely outcome was a home win but the match ended level.
  expect(france.resultAccuracy).toBe(0);
  expect(france.brier).toBeCloseTo(0.7 ** 2 + (0.2 - 1) ** 2 + 0.1 ** 2, 3);
});

test("teamPerformances: aliases collapse and table sorts by over/under-performance", () => {
  const rows = [
    row("Czechia", "Brazil", [0.2, 0.3, 0.5], [0, 1]), // Brazil expected win, delivered
    row("Czech Republic", "Haiti", [0.5, 0.3, 0.2], [1, 1]), // draw = underperformance
    row("Spain", "Jordan", [0.7, 0.2, 0.1], [0, 1]), // upset: model overrated Spain
  ];
  const perf = teamPerformances(rows);
  const czech = perf.filter((entry) => entry.team === "Czech Republic");
  expect(czech).toHaveLength(1);
  expect(czech[0]!.matches).toBe(2);
  expect(czech[0]!.points).toBe(1); // 0 vs Brazil + 1 vs Haiti
  expect(czech[0]!.expectedPoints).toBeCloseTo(0.9 + 1.8, 3);

  const deltas = perf.map((entry) => entry.deltaPoints);
  expect(deltas).toEqual([...deltas].sort((a, b) => b - a));
  expect(perf[0]!.team).toBe("Jordan"); // +0.95 for winning as underdog
  expect(perf.at(-1)!.team).toBe("Spain"); // -0.7
});

test("teamPerformances: empty rows yield an empty list and explanatory board", () => {
  expect(teamPerformances([])).toEqual([]);
  expect(fmtPerformanceBoard([])).toContain("sem jogos finalizados");
});

test("fmtPerformanceBoard: separates over- and under-performers and honors limit", () => {
  const rows = [
    row("Alpha", "Beta", [0.7, 0.2, 0.1], [1, 0]),
    row("Gamma", "Delta", [0.55, 0.3, 0.15], [1, 0]),
    row("Epsilon", "Zeta", [0.75, 0.15, 0.1], [0, 1]),
    row("Eta", "Theta", [0.6, 0.25, 0.15], [0, 1]),
  ];
  const perf = teamPerformances(rows);
  const board = fmtPerformanceBoard(perf, 1);
  expect(board).toContain("DESEMPENHO vs MODELO");
  expect(board).toContain("Superaram o modelo");
  expect(board).toContain("Abaixo do modelo");
  expect(board).toContain("Zeta"); // biggest over-performer (+2.55)
  expect(board).not.toContain("Gamma");
  expect(board).toContain("Epsilon"); // biggest under-performer (-2.4)
  expect(board).not.toContain("Eta");
});

test("teamReport: resolves a team case-insensitively and lists its matches", () => {
  const rows = [
    row("Brazil", "Haiti", [0.65, 0.25, 0.1], [2, 0], [2, 0], "First Stage"),
    row("Morocco", "Brazil", [0.2, 0.3, 0.5], [1, 1], [1, 1], "Round of 32"),
    row("France", "Haiti", [0.7, 0.2, 0.1], [3, 0], [2, 0], "First Stage"),
  ];
  const report = teamReport(rows, "brazil")!;
  expect(report.performance.team).toBe("Brazil");
  expect(report.performance.matches).toBe(2);
  expect(report.performance.wins).toBe(1);
  expect(report.performance.draws).toBe(1);
  expect(report.performance.points).toBe(4);
  expect(report.matches.map((match) => match.opponent)).toEqual(["Haiti", "Morocco"]);
  expect(report.matches[0]!.home).toBe(true);
  expect(report.matches[1]!.home).toBe(false);
  expect(report.matches[0]!.expectedPoints).toBeCloseTo(2.2, 3);
  expect(report.matches[1]!.result).toBe("E");
  expect(report.matches[1]!.actualPoints).toBe(1);

  const text = fmtTeamPerformance(report.performance, report.matches);
  expect(text).toContain("DESEMPENHO vs MODELO");
  expect(text).toContain("Brazil");
  expect(text).toContain("1V · 1E · 0D");
  expect(text).toContain("Jogo a jogo");
  expect(text).toContain("@");
});

test("teamReport: partial query resolves only when unambiguous", () => {
  const rows = [
    row("Brazil", "Haiti", [0.65, 0.25, 0.1], [2, 0]),
    row("France", "Mexico", [0.6, 0.25, 0.15], [1, 0]),
  ];
  expect(teamReport(rows, "hait")?.performance.team).toBe("Haiti");
  expect(teamReport(rows, "does-not-exist")).toBeNull();
  // "a" appears in several teams -> ambiguous, must not guess.
  expect(teamReport(rows, "a")).toBeNull();
});
