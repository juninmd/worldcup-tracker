import { isFinished, isLive, mergedSeasonEvents, timeline, findPlayer } from "./sportsdb.ts";
import { flag } from "./format.ts";
import { sendMessage, sendPhoto } from "./telegram.ts";
import { scorersChartUrl } from "./charts.ts";
import { mapConcurrent } from "./concurrency.ts";

export interface Scorer {
  player: string;
  team: string;
  goals: number;
}

const isGoal = (tl: { strTimeline: string; strTimelineDetail: string | null }) =>
  /goal/i.test(tl.strTimeline) && !/own|missed|disallow/i.test(tl.strTimelineDetail ?? "");

/** Aggregate goals per player across every played match of the season. */
export async function topScorers(): Promise<Scorer[]> {
  // Merged feed (season + recent day feeds) so live/just-finished matches count too.
  const all = await mergedSeasonEvents();
  const played = all.filter((e) => isFinished(e) || isLive(e));
  const tally = new Map<string, Scorer>();

  // Bounded concurrency keeps cold-cache latency low without bursting the free FIFA API.
  const goalLists = await mapConcurrent(played, 6, (e) =>
    // One match's timeline outage must not wipe the whole table (and the daily menu with it).
    timeline(e.idEvent).catch((err: Error) => {
      console.error(`scorers: timeline ${e.idEvent} failed:`, err.message);
      return [];
    }),
  );
  for (const goals of goalLists) {
    for (const g of goals) {
      if (!isGoal(g) || !g.strPlayer) continue;
      const team = g.strTeam ?? "";
      const key = `${g.strPlayer}|${team}`;
      const cur = tally.get(key) ?? { player: g.strPlayer, team, goals: 0 };
      cur.goals++;
      tally.set(key, cur);
    }
  }
  return [...tally.values()].sort(
    (a, b) => b.goals - a.goals || a.player.localeCompare(b.player),
  );
}

export function fmtScorers(list: Scorer[]): string {
  if (!list.length) return "📊 *ARTILHARIA* — _sem gols registrados ainda._";
  const medal = (i: number) => ["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`;
  const rows = list
    .slice(0, 15)
    .map((s, i) => `${medal(i)} ${flag(s.team)} *${s.player}* (${s.team}) — *${s.goals}* ⚽️`);
  return [`📊 *ARTILHARIA — Copa do Mundo 2026*`, ``, ...rows].join("\n");
}

export async function postTopScorers(): Promise<Scorer[]> {
  const list = await topScorers();
  const leader = list[0];
  const pl = leader ? await findPlayer(leader.player) : null;
  const img = pl?.strCutout || pl?.strThumb;
  if (img) await sendPhoto(img, fmtScorers(list));
  else await sendMessage(fmtScorers(list));
  const chart = scorersChartUrl(list);
  if (chart) await sendPhoto(chart, "📊 Artilharia — Copa do Mundo 2026");
  return list;
}
