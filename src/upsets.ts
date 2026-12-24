import type { EvaluatedPrediction } from "./metrics.ts";
import { buildLeakFreeBacktest } from "./metrics.ts";
import { canonicalTeam } from "./elo.ts";
import { flag, pct } from "./format.ts";
import { resolveTeam } from "./teamperformance.ts";
import { mergedSeasonEvents } from "./sportsdb.ts";
import { sendMessage } from "./telegram.ts";

export type MatchOutcomeCode = "H" | "D" | "A";
export type UpsetKind = "expected" | "draw" | "zebra";

export interface MatchSurprise {
  eventId: string;
  stage: string;
  home: string;
  away: string;
  actualHome: number;
  actualAway: number;
  outcome: MatchOutcomeCode;
  actualProbability: number;
  favorite: string | null;
  favoriteProbability: number;
  surprise: number;
  kind: UpsetKind;
}

export interface UpsetSummary {
  matches: number;
  confirmed: number;
  draws: number;
  zebras: number;
  averageSurprise: number;
}

export interface TeamSurprises {
  team: string;
  played: number;
  asFavorite: number;
  confirmed: number;
  stumbles: number;
  zebras: number;
  matches: MatchSurprise[];
}

const round = (value: number, digits = 3): number => Number(value.toFixed(digits));

const outcomeOfScore = (home: number, away: number): MatchOutcomeCode =>
  home > away ? "H" : home === away ? "D" : "A";

/** Every finished match ranked by how unlikely its real result was for the
 *  leak-free pre-match model. Teams are canonicalized so aliases collapse. */
export function matchSurprises(rows: EvaluatedPrediction[]): MatchSurprise[] {
  return rows.map((row) => {
    const home = canonicalTeam(row.home);
    const away = canonicalTeam(row.away);
    const outcome = outcomeOfScore(row.actualHome, row.actualAway);
    const actualProbability = outcome === "H" ? row.pHome : outcome === "D" ? row.pDraw : row.pAway;
    const favorite = row.pHome > row.pAway ? home : row.pAway > row.pHome ? away : null;
    const favoriteProbability = Math.max(row.pHome, row.pAway);
    const kind: UpsetKind = outcome === "D"
      ? "draw"
      : favorite === null || (outcome === "H" && favorite === home) || (outcome === "A" && favorite === away)
        ? "expected"
        : "zebra";
    return {
      eventId: row.eventId,
      stage: row.stage ?? "Sem fase",
      home,
      away,
      actualHome: row.actualHome,
      actualAway: row.actualAway,
      outcome,
      actualProbability: round(actualProbability),
      favorite,
      favoriteProbability: round(favoriteProbability),
      surprise: round(1 - actualProbability),
      kind,
    };
  });
}

const compareSurprises = (a: MatchSurprise, b: MatchSurprise): number =>
  b.surprise - a.surprise ||
  a.actualProbability - b.actualProbability ||
  b.favoriteProbability - a.favoriteProbability ||
  a.eventId.localeCompare(b.eventId);

/** Biggest non-expected results (underdog wins and draws), most surprising first. */
export function topSurprises(list: MatchSurprise[], limit = 8): MatchSurprise[] {
  return list
    .filter((match) => match.kind !== "expected")
    .sort(compareSurprises)
    .slice(0, Math.max(0, limit));
}

export function summarizeSurprises(list: MatchSurprise[]): UpsetSummary {
  const draws = list.filter((match) => match.kind === "draw").length;
  const zebras = list.filter((match) => match.kind === "zebra").length;
  const total = list.reduce((sum, match) => sum + match.surprise, 0);
  return {
    matches: list.length,
    confirmed: list.length - draws - zebras,
    draws,
    zebras,
    averageSurprise: list.length ? round(total / list.length) : 0,
  };
}

const KIND_LABEL: Record<UpsetKind, string> = {
  expected: "✅ favorito confirmado",
  draw: "🤝 empate",
  zebra: "🦓 zebra",
};

function favoriteText(match: MatchSurprise): string {
  return match.favorite
    ? `favorito ${flag(match.favorite)} ${match.favorite} ${pct(match.favoriteProbability)}`
    : `sem favorito claro (${pct(match.favoriteProbability)})`;
}

function outcomeText(match: MatchSurprise): string {
  if (match.outcome === "D") return "empate";
  const winner = match.outcome === "H" ? match.home : match.away;
  return `vitória de ${winner}`;
}

function surpriseLine(match: MatchSurprise): string {
  return `${match.stage} — ${flag(match.home)} *${match.home}* ${match.actualHome}×${match.actualAway} *${match.away}* ${flag(match.away)}`
    + `\n   ${KIND_LABEL[match.kind]} · modelo dava ${pct(match.actualProbability)} (${outcomeText(match)})`
    + ` · ${favoriteText(match)} · surpresa ${pct(match.surprise)}`;
}

export function fmtUpsetBoard(list: MatchSurprise[], limit = 8): string {
  if (!list.length) {
    return "🎲 *ZEBRAS E SURPRESAS* — _sem jogos finalizados para avaliar._";
  }
  const summary = summarizeSurprises(list);
  const ranked = topSurprises(list, limit);
  const lines = [
    "🎲 *ZEBRAS E SURPRESAS — Copa do Mundo 2026*",
    `_${summary.matches} jogos · ${summary.confirmed} favoritos confirmados · ${summary.draws} empates · `
      + `${summary.zebras} zebras · surpresa média ${pct(summary.averageSurprise)}_`,
    "",
  ];
  if (!ranked.length) {
    lines.push("_Nenhuma zebra ou empate até agora: o modelo confirmou todos os favoritos._");
  } else {
    lines.push("*Maiores surpresas:*");
    ranked.forEach((match, index) => {
      lines.push(`${index + 1}. ${surpriseLine(match)}`);
    });
  }
  lines.push("", "_Surpresa = 1 − probabilidade que o modelo dava ao resultado real (backtest temporal)._");
  return lines.join("\n");
}

function winnerOf(match: MatchSurprise): string | null {
  return match.outcome === "H" ? match.home : match.outcome === "A" ? match.away : null;
}

/** A team's finished matches ordered by surprise, plus how often it confirmed
 *  favoritism, stumbled as favorite, or won as underdog. */
export function teamSurprises(rows: EvaluatedPrediction[], query: string): TeamSurprises | null {
  const team = resolveTeam(rows, query);
  if (!team) return null;
  const matches = matchSurprises(rows)
    .filter((match) => match.home === team || match.away === team)
    .sort(compareSurprises);
  const asFavorite = matches.filter((match) => match.favorite === team).length;
  const confirmed = matches.filter((match) => match.favorite === team && match.kind === "expected").length;
  const stumbles = matches.filter((match) => match.favorite === team && match.kind !== "expected").length;
  const zebras = matches.filter((match) => match.kind === "zebra" && winnerOf(match) === team).length;
  return { team, played: matches.length, asFavorite, confirmed, stumbles, zebras, matches };
}

function teamMatchLine(team: string, match: MatchSurprise): string {
  const home = match.home === team;
  const goalsFor = home ? match.actualHome : match.actualAway;
  const goalsAgainst = home ? match.actualAway : match.actualHome;
  const opponent = home ? match.away : match.home;
  const result = goalsFor > goalsAgainst ? "V" : goalsFor === goalsAgainst ? "E" : "D";
  const venue = home ? "vs" : "@";
  const tag = match.kind === "zebra"
    ? (winnerOf(match) === team ? "🦓 zebra a favor" : "📉 tropeço como favorito")
    : "🤝 empate";
  return `• ${match.stage} ${venue} ${flag(opponent)} ${opponent}: *${goalsFor}×${goalsAgainst}* (${result})`
    + ` · ${tag} · modelo dava ${pct(match.actualProbability)} · surpresa ${pct(match.surprise)}`;
}

export function fmtTeamUpsets(report: TeamSurprises): string {
  const lines = [
    `🎲 *ZEBRAS E SURPRESAS — ${flag(report.team)} ${report.team}*`,
    `_${report.played} jogos · ${report.asFavorite} como favorito · ${report.confirmed} favoritos confirmados · `
      + `${report.stumbles} tropeços · ${report.zebras} zebras a favor_`,
    "",
  ];
  const surprises = report.matches.filter((match) => match.kind !== "expected").slice(0, 8);
  if (!surprises.length) {
    lines.push(`_Nenhuma zebra ou tropeço envolvendo ${report.team} até agora._`);
  } else {
    lines.push("*Jogos que fugiram do roteiro:*");
    for (const match of surprises) lines.push(teamMatchLine(report.team, match));
  }
  return lines.join("\n");
}

export async function loadUpsets(): Promise<MatchSurprise[]> {
  return matchSurprises(buildLeakFreeBacktest(await mergedSeasonEvents()));
}

export async function loadTeamUpsets(query: string): Promise<TeamSurprises | null> {
  return teamSurprises(buildLeakFreeBacktest(await mergedSeasonEvents()), query);
}

export async function postUpsets(query?: string): Promise<void> {
  const rows = buildLeakFreeBacktest(await mergedSeasonEvents());
  if (!query) {
    await sendMessage(fmtUpsetBoard(matchSurprises(rows)));
    return;
  }
  const report = teamSurprises(rows, query);
  if (!report) throw new Error(`no team matching "${query}" in finished matches`);
  await sendMessage(fmtTeamUpsets(report));
}
