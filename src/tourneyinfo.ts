import { nextWorldCupLine } from "./format.ts";
import { tournamentInfo } from "./sportsdb.ts";
import { sendMediaGroup, sendMessage } from "./telegram.ts";

function fmtDate(iso: string | null): string {
  if (!iso) return "?";
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" });
}

const days = (n: number) => `${n.toLocaleString("pt-BR")} dia${n !== 1 ? "s" : ""}`;

/** Countdown to the final; once its day is over, how long ago it ended and the wait for the next Cup. */
function countdown(endDate: string | null, today: Date): string[] {
  if (!endDate) return [];
  // The feed gives the day of the final, not its kickoff: count whole calendar days (UTC).
  const day = (d: Date) => Math.floor(d.getTime() / 86_400_000);
  const left = day(new Date(endDate)) - day(today);
  if (!Number.isFinite(left)) return [];
  if (left > 0) return [`⏳ ${days(left)} até a final`];
  if (left === 0) return [`⏳ A final é hoje`];
  return [`🏁 Encerrada há ${days(-left)}`, nextWorldCupLine(today)];
}

export function fmtTournamentInfo(info: Awaited<ReturnType<typeof tournamentInfo>>, today = new Date()): string {
  return [
    `🏆 *${info.name}*`,
    ``,
    `📅 ${fmtDate(info.startDate)} — ${fmtDate(info.endDate)}`,
    ...countdown(info.endDate, today),
  ].filter(Boolean).join("\n");
}

/** Official tournament artwork (poster + mascot + match ball) and countdown to the final. */
export async function postTournamentInfo(): Promise<void> {
  const info = await tournamentInfo();
  const art = [info.posterUrl, info.mascotUrl, info.matchBallUrl].filter((x): x is string => !!x);
  if (art.length) await sendMediaGroup(art, fmtTournamentInfo(info));
  else await sendMessage(fmtTournamentInfo(info));
}
