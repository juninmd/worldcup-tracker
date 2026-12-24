import type { EvaluatedPrediction } from "./metrics.ts";
import { brierScore, buildLeakFreeBacktest, isCorrectPrediction } from "./metrics.ts";
import { canonicalTeam } from "./elo.ts";
import { flag } from "./format.ts";
import { mergedSeasonEvents } from "./sportsdb.ts";
import { sendMessage } from "./telegram.ts";

export interface TeamPerformance {
  team: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  /** Points the pre-match 1X2 model expected: 3×P(win) + 1×P(draw). */
  expectedPoints: number;
  /** Actual points minus expected points; positive = beat the model. */
  deltaPoints: number;
  goalsFor: number;
  goalsAgainst: number;
  resultAccuracy: number;
  brier: number;
}

export interface TeamMatch {
  stage: string;
  opponent: string;
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: "V" | "E" | "D";
  expectedPoints: number;
  actualPoints: number;
  winProb: number;
  drawProb: number;
  correct: boolean;
}

const pointsFor = (result: "V" | "E" | "D"): number => result === "V" ? 3 : result === "E" ? 1 : 0;
const resultFor = (gf: number, ga: number): "V" | "E" | "D" => gf > ga ? "V" : gf === ga ? "E" : "D";
const pct = (value: number): string => `${Math.round(value * 100)}%`;

const round = (value: number, digits = 3): number => Number(value.toFixed(digits));
const signed = (value: number): string => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

interface TeamAccumulator {
  team: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  expectedPoints: number;
  goalsFor: number;
  goalsAgainst: number;
  brierSum: number;
  correctSum: number;
}

/** Per-team expected-vs-actual table from leak-free backtest rows. Teams are
 *  canonicalized so aliases (Czechia/Czech Republic) collapse into one entry. */
export function teamPerformances(rows: EvaluatedPrediction[]): TeamPerformance[] {
  const acc = new Map<string, TeamAccumulator>();
  for (const row of rows) {
    const brier = brierScore(row);
    const correct = isCorrectPrediction(row);
    const sides = [
      { team: row.home, gf: row.actualHome, ga: row.actualAway, pWin: row.pHome },
      { team: row.away, gf: row.actualAway, ga: row.actualHome, pWin: row.pAway },
    ];
    for (const side of sides) {
      const team = canonicalTeam(side.team);
      const entry = acc.get(team) ?? {
        team, matches: 0, wins: 0, draws: 0, losses: 0, points: 0,
        expectedPoints: 0, goalsFor: 0, goalsAgainst: 0, brierSum: 0, correctSum: 0,
      };
      const result = resultFor(side.gf, side.ga);
      entry.matches++;
      entry.wins += result === "V" ? 1 : 0;
      entry.draws += result === "E" ? 1 : 0;
      entry.losses += result === "D" ? 1 : 0;
      entry.points += pointsFor(result);
      entry.expectedPoints += 3 * side.pWin + row.pDraw;
      entry.goalsFor += side.gf;
      entry.goalsAgainst += side.ga;
      entry.brierSum += brier;
      entry.correctSum += correct ? 1 : 0;
      acc.set(team, entry);
    }
  }
  return [...acc.values()]
    .map(({ brierSum, correctSum, ...entry }) => ({
      ...entry,
      expectedPoints: round(entry.expectedPoints),
      deltaPoints: round(entry.points - entry.expectedPoints),
      brier: round(brierSum / entry.matches),
      resultAccuracy: round(correctSum / entry.matches),
    }))
    .sort((a, b) =>
      b.deltaPoints - a.deltaPoints ||
      b.points - a.points ||
      a.brier - b.brier ||
      a.team.localeCompare(b.team));
}

export function resolveTeam(rows: EvaluatedPrediction[], query: string): string | null {
  const teams = [...new Set(rows.flatMap((row) => [canonicalTeam(row.home), canonicalTeam(row.away)]))];
  const q = canonicalTeam(query).toLowerCase();
  const exact = teams.find((team) => team.toLowerCase() === q);
  if (exact) return exact;
  const partial = teams.filter((team) => team.toLowerCase().includes(q));
  return partial.length === 1 ? partial[0]! : null;
}

/** One team's backtest summary plus its match-by-match model expectations. */
export function teamReport(
  rows: EvaluatedPrediction[],
  query: string,
): { performance: TeamPerformance; matches: TeamMatch[] } | null {
  const team = resolveTeam(rows, query);
  if (!team) return null;
  const performance = teamPerformances(rows).find((entry) => entry.team === team);
  if (!performance) return null;

  const matches: TeamMatch[] = [];
  for (const row of rows) {
    const home = canonicalTeam(row.home) === team;
    const away = canonicalTeam(row.away) === team;
    if (!home && !away) continue;
    const gf = home ? row.actualHome : row.actualAway;
    const ga = home ? row.actualAway : row.actualHome;
    const pWin = home ? row.pHome : row.pAway;
    const result = resultFor(gf, ga);
    matches.push({
      stage: row.stage ?? "Sem fase",
      opponent: canonicalTeam(home ? row.away : row.home),
      home,
      goalsFor: gf,
      goalsAgainst: ga,
      result,
      expectedPoints: round(3 * pWin + row.pDraw),
      actualPoints: pointsFor(result),
      winProb: pWin,
      drawProb: row.pDraw,
      correct: isCorrectPrediction(row),
    });
  }
  return { performance, matches };
}

function boardRow(entry: TeamPerformance): string {
  const name = entry.team.padEnd(16).slice(0, 16);
  return `${name} ${String(entry.matches).padStart(2)}  ${String(entry.points).padStart(3)}  `
    + `${entry.expectedPoints.toFixed(1).padStart(5)}  ${signed(entry.deltaPoints).padStart(5)}`;
}

export function fmtPerformanceBoard(performances: TeamPerformance[], limit = 6): string {
  if (!performances.length) {
    return "📈 *DESEMPENHO vs MODELO* — _sem jogos finalizados para avaliar._";
  }
  const matches = performances.reduce((sum, entry) => sum + entry.matches, 0) / 2;
  const over = performances.filter((entry) => entry.deltaPoints > 0).slice(0, limit);
  const under = performances.filter((entry) => entry.deltaPoints < 0).slice(-limit).reverse();
  const header = "Time              J  Pts   Esp      Δ";
  const lines = [
    `📈 *DESEMPENHO vs MODELO — Copa 2026*`,
    `_${matches} jogos · ${performances.length} seleções · pontos esperados = 3×P(vitória) + P(empate) antes de cada jogo._`,
    ``,
  ];
  if (over.length) {
    lines.push(`▲ *Superaram o modelo*`, `\`${header}\``, ...over.map((entry) => `\`${boardRow(entry)}\``));
  }
  if (under.length) {
    if (over.length) lines.push(``);
    lines.push(`▼ *Abaixo do modelo*`, `\`${header}\``, ...under.map((entry) => `\`${boardRow(entry)}\``));
  }
  lines.push(``, `_Δ = pontos reais − esperados; backtest temporal sem vazamento._`);
  return lines.join("\n");
}

export function fmtTeamPerformance(performance: TeamPerformance, matches: TeamMatch[]): string {
  const lines = [
    `📈 *DESEMPENHO vs MODELO — ${flag(performance.team)} ${performance.team}*`,
    `_Backtest temporal: o modelo só vê resultados anteriores ao jogo._`,
    ``,
    `Campanha: *${performance.wins}V · ${performance.draws}E · ${performance.losses}D* — `
      + `*${performance.points} pts* em ${performance.matches} jogos`,
    `Pontos esperados: *${performance.expectedPoints.toFixed(1)}* → `
      + `*${signed(performance.deltaPoints)}* ${performance.deltaPoints >= 0 ? "acima" : "abaixo"} do modelo`,
    `Gols: *${performance.goalsFor}* marcados · *${performance.goalsAgainst}* sofridos`,
    `Acerto do modelo nos jogos: *${pct(performance.resultAccuracy)}* · Brier *${performance.brier.toFixed(3)}*`,
  ];
  if (matches.length) {
    lines.push(``, `*Jogo a jogo:*`);
    for (const match of matches) {
      const venue = match.home ? "vs" : "@";
      const score = `${match.goalsFor}×${match.goalsAgainst}`;
      lines.push(
        `• ${match.stage} ${venue} ${flag(match.opponent)} ${match.opponent}: *${score}* (${match.result})`
        + ` · ${pct(match.winProb)} vitória · ${match.actualPoints} pts vs ${match.expectedPoints.toFixed(1)} esperados`,
      );
    }
  }
  return lines.join("\n");
}

export async function loadPerformanceRows(): Promise<EvaluatedPrediction[]> {
  return buildLeakFreeBacktest(await mergedSeasonEvents());
}

export async function loadPerformanceBoard(): Promise<TeamPerformance[]> {
  return teamPerformances(await loadPerformanceRows());
}

export async function loadTeamReport(query: string): Promise<ReturnType<typeof teamReport>> {
  return teamReport(await loadPerformanceRows(), query);
}

export async function postPerformance(query?: string): Promise<void> {
  const rows = await loadPerformanceRows();
  if (!query) {
    await sendMessage(fmtPerformanceBoard(teamPerformances(rows)));
    return;
  }
  const report = teamReport(rows, query);
  if (!report) throw new Error(`no team matching "${query}" in finished matches`);
  await sendMessage(fmtTeamPerformance(report.performance, report.matches));
}
