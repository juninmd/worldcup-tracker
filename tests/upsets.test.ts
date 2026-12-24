import { expect, test } from "bun:test";
import type { EvaluatedPrediction } from "../src/metrics.ts";
import {
  fmtTeamUpsets,
  fmtUpsetBoard,
  matchSurprises,
  summarizeSurprises,
  teamSurprises,
  topSurprises,
} from "../src/upsets.ts";

function row(
  home: string,
  away: string,
  probs: [number, number, number],
  actual: [number, number],
  stage = "First Stage",
  eventId = `${home}-${away}`,
): EvaluatedPrediction {
  return {
    eventId,
    stage,
    home,
    away,
    pHome: probs[0],
    pDraw: probs[1],
    pAway: probs[2],
    predictedHome: 1,
    predictedAway: 1,
    actualHome: actual[0],
    actualAway: actual[1],
  };
}

test("matchSurprises: favorite win, zebra, draw and even odds", () => {
  const list = matchSurprises([
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0]), // expected
    row("Spain", "Jordan", [0.7, 0.2, 0.1], [0, 1]), // zebra
    row("France", "Mexico", [0.55, 0.3, 0.15], [1, 1]), // draw
    row("Canada", "Japan", [0.4, 0.2, 0.4], [2, 0]), // no clear favorite
  ]);

  expect(list[0]).toMatchObject({
    home: "Brazil",
    away: "Haiti",
    outcome: "H",
    kind: "expected",
    favorite: "Brazil",
    favoriteProbability: 0.8,
    actualProbability: 0.8,
    surprise: 0.2,
  });
  expect(list[1]).toMatchObject({
    outcome: "A",
    kind: "zebra",
    favorite: "Spain",
    favoriteProbability: 0.7,
    actualProbability: 0.1,
    surprise: 0.9,
  });
  expect(list[2]).toMatchObject({
    outcome: "D",
    kind: "draw",
    favorite: "France",
    actualProbability: 0.3,
    surprise: 0.7,
  });
  expect(list[3]).toMatchObject({
    kind: "expected",
    favorite: null,
    actualProbability: 0.4,
    surprise: 0.6,
  });
});

test("matchSurprises: canonicalizes aliases and keeps stages", () => {
  const [match] = matchSurprises([
    row("Czechia", "South Korea", [0.5, 0.25, 0.25], [1, 0], "Round of 32", "m1"),
  ]);
  expect(match!.home).toBe("Czech Republic");
  expect(match!.away).toBe("Korea Republic");
  expect(match!.stage).toBe("Round of 32");
});

test("topSurprises: ranks only non-expected results by surprise and respects limit", () => {
  const list = matchSurprises([
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0], "First Stage", "a"),
    row("Spain", "Jordan", [0.7, 0.2, 0.1], [0, 1], "First Stage", "b"),
    row("France", "Mexico", [0.55, 0.3, 0.15], [1, 1], "First Stage", "c"),
    row("Argentina", "Germany", [0.4, 0.35, 0.25], [0, 2], "Final", "d"),
  ]);
  const top = topSurprises(list, 2);
  expect(top.map((m) => m.eventId)).toEqual(["b", "d"]); // surprises 0.9, 0.7
  expect(topSurprises(list, 0)).toEqual([]);
  expect(topSurprises([list[0]!])).toEqual([]);
});

test("summarizeSurprises: counts kinds and averages surprise", () => {
  const list = matchSurprises([
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0]),
    row("Spain", "Jordan", [0.7, 0.2, 0.1], [0, 1]),
    row("France", "Mexico", [0.55, 0.3, 0.15], [1, 1]),
  ]);
  const summary = summarizeSurprises(list);
  expect(summary).toEqual({
    matches: 3,
    confirmed: 1,
    draws: 1,
    zebras: 1,
    averageSurprise: 0.6, // (0.2 + 0.9 + 0.7) / 3
  });
  expect(summarizeSurprises([])).toEqual({
    matches: 0, confirmed: 0, draws: 0, zebras: 0, averageSurprise: 0,
  });
});

test("fmtUpsetBoard: renders summary and biggest surprises without expected wins", () => {
  const list = matchSurprises([
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0]),
    row("Spain", "Jordan", [0.7, 0.2, 0.1], [0, 1], "Round of 32"),
    row("France", "Mexico", [0.55, 0.3, 0.15], [1, 1]),
  ]);
  const board = fmtUpsetBoard(list, 2);
  expect(board).toContain("ZEBRAS E SURPRESAS");
  expect(board).toContain("3 jogos · 1 favoritos confirmados · 1 empates · 1 zebras");
  expect(board).toContain("surpresa média 60%");
  expect(board).toContain("Spain");
  expect(board).toContain("Jordan");
  expect(board).toContain("0×1");
  expect(board).toContain("zebra");
  expect(board).toContain("90%");
  expect(board).toContain("France");
  expect(board).toContain("70%");
  expect(board).not.toContain("Brazil");
  expect(board).toContain("Surpresa = 1");
});

test("fmtUpsetBoard: empty state and all-favorites state", () => {
  expect(fmtUpsetBoard([])).toContain("sem jogos finalizados");
  const favoritesOnly = matchSurprises([
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0]),
  ]);
  const board = fmtUpsetBoard(favoritesOnly);
  expect(board).toContain("1 jogos · 1 favoritos confirmados · 0 empates · 0 zebras");
  expect(board).toContain("Nenhuma zebra ou empate");
});

test("teamSurprises: resolves team and counts favoritism, stumbles and zebras", () => {
  const rows = [
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0], "First Stage", "a"),
    row("Spain", "Brazil", [0.6, 0.25, 0.15], [1, 2], "Round of 16", "b"), // Brazil zebra
    row("Brazil", "France", [0.5, 0.25, 0.25], [1, 1], "Quarter-final", "c"), // draw as favorite
  ];
  const report = teamSurprises(rows, "brazil")!;
  expect(report.team).toBe("Brazil");
  expect(report.played).toBe(3);
  expect(report.asFavorite).toBe(2);
  expect(report.confirmed).toBe(1);
  expect(report.stumbles).toBe(1);
  expect(report.zebras).toBe(1);
  expect(report.matches.map((m) => m.eventId)).toEqual(["b", "c", "a"]); // most surprising first

  expect(teamSurprises(rows, "spai")?.team).toBe("Spain");
  expect(teamSurprises(rows, "does-not-exist")).toBeNull();
  expect(teamSurprises(rows, "a")).toBeNull(); // ambiguous partial query
});

test("fmtTeamUpsets: lists surprising games from the team's perspective", () => {
  const rows = [
    row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0], "First Stage", "a"),
    row("Spain", "Brazil", [0.6, 0.25, 0.15], [1, 2], "Round of 16", "b"),
    row("Brazil", "France", [0.5, 0.25, 0.25], [1, 1], "Quarter-final", "c"),
  ];
  const text = fmtTeamUpsets(teamSurprises(rows, "Brazil")!);
  expect(text).toContain("ZEBRAS E SURPRESAS");
  expect(text).toContain("Brazil");
  expect(text).toContain("3 jogos · 2 como favorito · 1 favoritos confirmados · 1 tropeços · 1 zebras a favor");
  expect(text).toContain("@");
  expect(text).toContain("2×1");
  expect(text).toContain("zebra a favor");
  expect(text).toContain("vs");
  expect(text).toContain("1×1");
  expect(text).toContain("empate");
  expect(text).not.toContain("Haiti");
});

test("fmtTeamUpsets: team with no surprises has an explanatory empty state", () => {
  const rows = [row("Brazil", "Haiti", [0.8, 0.15, 0.05], [3, 0])];
  const text = fmtTeamUpsets(teamSurprises(rows, "Brazil")!);
  expect(text).toContain("1 jogos · 1 como favorito · 1 favoritos confirmados · 0 tropeços · 0 zebras a favor");
  expect(text).toContain("Nenhuma zebra ou tropeço envolvendo Brazil");
});
