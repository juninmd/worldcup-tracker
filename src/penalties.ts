import { isFinishedStatus, type WcEvent } from "./types.ts";
import { mergedSeasonEvents } from "./sportsdb.ts";
import { flag } from "./format.ts";
import { sendMessage } from "./telegram.ts";

export interface PenaltyShootout {
  eventId: string;
  date: string;
  dateLabel: string;
  stage: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  homePens: number;
  awayPens: number;
  winner: string;
  loser: string;
  penaltyGoals: number;
  margin: number;
}

export interface ShootoutRecord {
  team: string;
  played: number;
  wins: number;
  losses: number;
  penaltiesFor: number;
  penaltiesAgainst: number;
}

function parsePenaltyScore(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

function parseScore(raw: string | null | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function shortDate(dateEvent: string): string {
  const match = dateEvent.match(/^\d{4}-(\d{2})-(\d{2})/);
  return match ? `${match[2]}/${match[1]}` : dateEvent;
}

/** Finished matches decided by a penalty shootout, oldest first. */
export function penaltyShootouts(events: WcEvent[]): PenaltyShootout[] {
  const out: PenaltyShootout[] = [];
  for (const e of events) {
    if (!isFinishedStatus(e)) continue;
    const homePens = parsePenaltyScore(e.intHomePenaltyScore);
    const awayPens = parsePenaltyScore(e.intAwayPenaltyScore);
    if (homePens === null || awayPens === null || homePens === awayPens) continue;
    const homeWon = homePens > awayPens;
    out.push({
      eventId: e.idEvent,
      date: e.dateEvent,
      dateLabel: shortDate(e.dateEvent),
      stage: e.strStage ?? "Mata-mata",
      home: e.strHomeTeam,
      away: e.strAwayTeam,
      homeScore: parseScore(e.intHomeScore),
      awayScore: parseScore(e.intAwayScore),
      homePens,
      awayPens,
      winner: homeWon ? e.strHomeTeam : e.strAwayTeam,
      loser: homeWon ? e.strAwayTeam : e.strHomeTeam,
      penaltyGoals: homePens + awayPens,
      margin: Math.abs(homePens - awayPens),
    });
  }
  return out.sort((a, b) =>
    a.date.localeCompare(b.date) ||
    (a.eventId ?? "").localeCompare(b.eventId ?? "") ||
    a.home.localeCompare(b.home));
}

/** Shootout record per team aggregated from the shootout list. */
export function shootoutRecords(list: PenaltyShootout[]): ShootoutRecord[] {
  const tally = new Map<string, ShootoutRecord>();
  const add = (team: string, won: boolean, scored: number, conceded: number) => {
    const cur = tally.get(team) ?? {
      team, played: 0, wins: 0, losses: 0, penaltiesFor: 0, penaltiesAgainst: 0,
    };
    cur.played++;
    if (won) cur.wins++;
    else cur.losses++;
    cur.penaltiesFor += scored;
    cur.penaltiesAgainst += conceded;
    tally.set(team, cur);
  };
  for (const s of list) {
    const homeWon = s.homePens > s.awayPens;
    add(s.home, homeWon, s.homePens, s.awayPens);
    add(s.away, !homeWon, s.awayPens, s.homePens);
  }
  return [...tally.values()].sort((a, b) =>
    b.wins - a.wins ||
    a.losses - b.losses ||
    (b.penaltiesFor - b.penaltiesAgainst) - (a.penaltiesFor - a.penaltiesAgainst) ||
    b.played - a.played ||
    a.team.localeCompare(b.team));
}

const decimal = (value: number): string => value.toFixed(1).replace(".", ",");

export function fmtPenalties(list: PenaltyShootout[]): string {
  if (!list.length) {
    return "🥅 *DISPUTAS DE PÊNALTI* — _nenhuma decisão por pênaltis registrada ainda._";
  }
  const totalGoals = list.reduce((sum, s) => sum + s.penaltyGoals, 0);
  const avg = totalGoals / list.length;
  const lines = [
    "🥅 *DISPUTAS DE PÊNALTI — Copa do Mundo 2026*",
    `_${list.length} ${list.length === 1 ? "decisão" : "decisões"} · ${totalGoals} cobranças convertidas · média ${decimal(avg)} por disputa_`,
    "",
    "*Decisões:*",
  ];
  for (const s of list) {
    lines.push(
      `• ${s.stage} — ${flag(s.home)} ${s.home} ${s.homeScore} (${s.homePens}) × (${s.awayPens}) ${s.awayScore} ${flag(s.away)} ${s.away}`,
      `  → classificado: ${flag(s.winner)} *${s.winner}* · ${s.dateLabel}`,
    );
  }
  const records = shootoutRecords(list);
  lines.push("", "*Campanha nas decisões:*");
  for (const r of records) {
    const diff = r.penaltiesFor - r.penaltiesAgainst;
    lines.push(
      `${flag(r.team)} *${r.team}* — ${r.wins}V · ${r.losses}D · `
        + `${r.penaltiesFor} pênaltis convertidos (saldo ${diff > 0 ? "+" : ""}${diff})`,
    );
  }
  return lines.join("\n");
}

export async function loadShootouts(): Promise<PenaltyShootout[]> {
  return penaltyShootouts(await mergedSeasonEvents());
}

export async function postPenalties(): Promise<PenaltyShootout[]> {
  const list = await loadShootouts();
  await sendMessage(fmtPenalties(list));
  return list;
}
