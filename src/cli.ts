import { bracketAwareChampionForecast, championForecast } from "./champion.ts";
import { predictMatch } from "./predict.ts";
import { postDailyMenu, ratingsNow, replayDate, trackForever } from "./engine.ts";
import { postTournamentProjection } from "./engine.ts";
import { isFinished, mergedSeasonEvents } from "./sportsdb.ts";
import { fmtScorers, postTopScorers, topScorers } from "./scorers.ts";
import { fmtCards, postTopCards, topCards } from "./cards.ts";
import { fmtPenalties, loadShootouts, postPenalties } from "./penalties.ts";
import { buildMatchDigest, analyzeMatch, fmtAnalysis, postMatchAnalysis } from "./analysis.ts";
import { fmtVenues, postVenues, venueTable } from "./venues.ts";
import { findTeamId, fmtSquad, postSquad } from "./squad.ts";
import { squadPlayers } from "./sportsdb.ts";
import { fmtTrivia, postTrivia, trivia } from "./trivia.ts";
import { fmtGoalTimes, goalTimeDistribution, postGoalTimes } from "./goaltimes.ts";
import { fmtLive, liveMatches, postLive } from "./live.ts";
import { fmtHighlights, highlightMatches, postHighlights } from "./highlights.ts";
import { fmtHeadToHead, headToHead, postHeadToHead } from "./h2h.ts";
import { fmtStreaks, postStreaks, streaks } from "./streaks.ts";
import { confederationTable, fmtConfederations, postConfederations } from "./confederations.ts";
import { postTournamentInfo, fmtTournamentInfo } from "./tourneyinfo.ts";
import { tournamentInfo } from "./sportsdb.ts";
import { postDetails } from "./details.ts";
import { fmtCurrentStandings, fmtKnockout, postStandings, postKnockout } from "./standings.ts";
import { fmtTournamentProjection, isTournamentDecided, tournamentProjection } from "./tournament.ts";
import { homologateForecast, homologateFull, homologateTelegramDryRun } from "./homologation.ts";
import { buildLeakFreeBacktest, evaluatePredictions, fmtModelMetrics } from "./metrics.ts";
import { evaluatedPredictionSnapshots, settlePredictionSnapshot } from "./db.ts";
import { brazilMetrics, fmtBrazilMetrics } from "./brazil.ts";
import { checkSourceHealthAlerts, fmtOperationalStatus, runtimeStatus } from "./operations.ts";
import { TOPIC_CONFIG } from "./news.ts";
import { LEAGUES_CONFIG } from "./leagues.ts";
import { describeFailure } from "./errors.ts";

// Bun prints the source around the throw, which says nothing to who only typed a command.
process.on("uncaughtException", (err) => {
  console.error(describeFailure(err));
  process.exit(1);
});

function todayBRT(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

const [cmd, ...rest] = process.argv.slice(2);
const USAGE = "commands: menu [date] | track | homologate [date|forecast|full|telegram-dry-run] [--send] | predict <H> <A> | champion | forecast [--send] | metrics | performance [team] [--send] | brazil | 2030 [--send] | status | scorers [--send] | cards [--send] | penalties [--send] | upsets [team] [--send] | venues [--send] | squad <team> [--send] | trivia [--send] | goaltimes [--send] | live [--send] | highlights [--send] | h2h <A> <B> [--send] | streaks [--send] | confederations [--send] | info [--send] | details <team> | analysis <team> [--send] | standings [--send] | bracket [--send] | news [topic] [--send] | table [league] [--send] | selecao [--send]";

switch (cmd) {
  case undefined:
  case "help":
  case "--help":
  case "-h":
    console.log(USAGE);
    break;
  case "menu": {
    await postDailyMenu(rest[0] ?? todayBRT());
    console.log("Daily menu sent.");
    break;
  }
  case "track":
    await trackForever();
    break;
  case "homologate":
  case "replay": {
    if (rest[0] === "full" || rest[0] === "production" || rest[0] === "prod") {
      const result = await homologateFull(rest.includes("--send"));
      console.log(JSON.stringify(result, null, 2));
      if (result.problems.length) process.exitCode = 1;
      break;
    }
    if (rest[0] === "forecast" || rest[0] === "chama") {
      const result = await homologateForecast(rest.includes("--send"));
      console.log(JSON.stringify(result, null, 2));
      if (result.problems.length) process.exitCode = 1;
      break;
    }
    if (rest[0] === "telegram" || rest[0] === "telegram-dry-run") {
      const result = await homologateTelegramDryRun();
      const out = rest.includes("--verbose") ? result : { ...result, mediaChecks: undefined };
      console.log(JSON.stringify(out, null, 2));
      if (result.problems.length) process.exitCode = 1;
      break;
    }
    await replayDate(rest[0] ?? "2026-06-13");
    console.log("Replay done.");
    break;
  }
  case "predict": {
    const { all, table } = await ratingsNow();
    const [home, away] = [rest[0], rest[1]];
    if (!home || !away) { console.error("usage: predict <Home> <Away>"); process.exitCode = 1; break; }
    console.log(predictMatch(table, home, away, all));
    break;
  }
  case "scorers": {
    if (rest[0] === "--send") { await postTopScorers(); console.log("Scorers sent."); break; }
    console.log(fmtScorers(await topScorers()));
    break;
  }
  case "venues":
  case "estadios": {
    if (rest[0] === "--send") { await postVenues(); console.log("Venues sent."); break; }
    console.log(fmtVenues(await venueTable()));
    break;
  }
  case "squad":
  case "elenco": {
    const q = rest.filter((r) => r !== "--send").join(" ").trim();
    if (!q) { console.error("usage: squad <team> [--send]"); process.exitCode = 1; break; }
    if (rest.includes("--send")) {
      try { await postSquad(q); console.log("Squad sent."); }
      catch (err) { console.error((err as Error).message); process.exitCode = 1; }
      break;
    }
    const team = await findTeamId(q);
    if (!team) { console.error(`no team matching "${q}"`); process.exitCode = 1; break; }
    console.log(fmtSquad(team.name, await squadPlayers(team.id)));
    break;
  }
  case "trivia":
  case "curiosidades": {
    if (rest[0] === "--send") { await postTrivia(); console.log("Trivia sent."); break; }
    console.log(fmtTrivia(await trivia()));
    break;
  }
  case "goaltimes":
  case "minutos": {
    if (rest[0] === "--send") { await postGoalTimes(); console.log("Goal times sent."); break; }
    console.log(fmtGoalTimes(await goalTimeDistribution()));
    break;
  }
  case "live":
  case "aovivo": {
    if (rest[0] === "--send") { await postLive(); console.log("Live sent."); break; }
    console.log(fmtLive(await liveMatches()));
    break;
  }
  case "highlights":
  case "melhores": {
    if (rest[0] === "--send") { await postHighlights(); console.log("Highlights sent."); break; }
    console.log(fmtHighlights(await highlightMatches()));
    break;
  }
  case "h2h":
  case "confronto": {
    const send = rest.includes("--send");
    const [a, b] = rest.filter((r) => r !== "--send");
    if (!a || !b) { console.error("usage: h2h <TeamA> <TeamB> [--send]"); process.exitCode = 1; break; }
    if (send) { await postHeadToHead(a, b); console.log("H2H sent."); break; }
    console.log(fmtHeadToHead(await headToHead(a, b), a, b));
    break;
  }
  case "streaks":
  case "sequencias": {
    if (rest[0] === "--send") { await postStreaks(); console.log("Streaks sent."); break; }
    console.log(fmtStreaks(await streaks()));
    break;
  }
  case "confederations":
  case "confederacoes": {
    if (rest[0] === "--send") { await postConfederations(); console.log("Confederations sent."); break; }
    console.log(fmtConfederations(await confederationTable()));
    break;
  }
  case "info":
  case "sobre": {
    if (rest[0] === "--send") { await postTournamentInfo(); console.log("Tournament info sent."); break; }
    console.log(fmtTournamentInfo(await tournamentInfo()));
    break;
  }
  case "details": {
    const q = (rest[0] ?? "").trim().toLowerCase();
    if (!q) { console.error("usage: details <team>"); process.exitCode = 1; break; }
    const e = (await mergedSeasonEvents()).find((x) => x.strEvent.toLowerCase().includes(q));
    if (!e) { console.error(`no event matching "${rest[0]}"`); process.exitCode = 1; break; }
    await postDetails(e);
    console.log(`Details sent: ${e.strEvent}`);
    break;
  }
  case "cards": {
    if (rest[0] === "--send") { await postTopCards(); console.log("Cards sent."); break; }
    console.log(fmtCards(await topCards()));
    break;
  }
  case "penalties":
  case "penaltis":
  case "shootouts": {
    if (rest[0] === "--send") { await postPenalties(); console.log("Penalties sent."); break; }
    console.log(fmtPenalties(await loadShootouts()));
    break;
  }
  case "analysis":
  case "analise": {
    const send = rest[rest.length - 1] === "--send";
    const q = (send ? rest.slice(0, -1) : rest).join(" ").trim().toLowerCase();
    if (!q) { console.error("usage: analysis <team> [--send]"); process.exitCode = 1; break; }
    const e = (await mergedSeasonEvents()).find((x) => x.strEvent.toLowerCase().includes(q));
    if (!e) { console.error(`no event matching "${q}"`); process.exitCode = 1; break; }
    if (send) {
      await postMatchAnalysis(e);
      console.log(`Analysis sent: ${e.strEvent}`);
      break;
    }
    const digest = await buildMatchDigest(e);
    const analysis = await analyzeMatch(digest);
    console.log(fmtAnalysis(digest, analysis));
    break;
  }
  case "standings":
  case "tabela": {
    if (rest[0] === "--send") { await postStandings(); console.log("Standings sent."); break; }
    console.log(await fmtCurrentStandings());
    break;
  }
  case "bracket":
  case "mata-mata": {
    if (rest[0] === "--send") { await postKnockout(); console.log("Knockout sent."); break; }
    console.log(await fmtKnockout());
    break;
  }
  case "forecast":
  case "chama": {
    if (rest[0] === "--send") { await postTournamentProjection(); console.log("Tournament projection sent."); break; }
    console.log(fmtTournamentProjection(await tournamentProjection()));
    break;
  }
  case "simulate":
  case "simular": {
    const { tournamentProjection } = await import("./tournament.ts");
    const { simulateKnockout, fmtSimulation } = await import("./simulate.ts");
    const { all, table } = await ratingsNow();
    const sim = simulateKnockout(await tournamentProjection(), table, all);
    console.log(sim ? fmtSimulation(sim) : "no knockout bracket to simulate");
    break;
  }
  case "oracle":
  case "oraculo": {
    const { tournamentProjection } = await import("./tournament.ts");
    const { simulateKnockout } = await import("./simulate.ts");
    const { bracketOracle, fmtBracketOracle, postBracketOracle } = await import("./oracle.ts");
    const projection = await tournamentProjection();
    const { all, table } = await ratingsNow();
    const sim = simulateKnockout(projection, table, all);
    if (!sim) { console.error("no knockout bracket to evaluate"); process.exitCode = 1; break; }
    if (rest[0] === "--send") { await postBracketOracle(projection, sim); console.log("Oracle sent."); break; }
    console.log(fmtBracketOracle(await bracketOracle(projection, sim)));
    break;
  }
  case "champion": {
    const { table, all } = await ratingsNow();
    const teams = [...new Set(all.flatMap((e) => [e.strHomeTeam, e.strAwayTeam]))];
    const projection = await tournamentProjection();
    if (isTournamentDecided(projection)) {
      console.log(`Copa encerrada. Campeão: ${projection.champion}`);
      break;
    }
    const { simulateKnockout } = await import("./simulate.ts");
    const simulation = simulateKnockout(projection, table, all);
    const odds = bracketAwareChampionForecast(championForecast(table, teams), simulation?.title ?? null);
    for (const c of odds.slice(0, 10))
      console.log(`${(c.prob * 100).toFixed(1)}%  ${c.team} (Elo ${c.elo}, elenco +${c.playerQuality}, força ${c.strength})`);
    break;
  }
  case "metrics":
  case "metricas": {
    const all = await mergedSeasonEvents();
    for (const event of all.filter(isFinished)) settlePredictionSnapshot(event);
    const production = evaluatedPredictionSnapshots();
    console.log("=== PRODUÇÃO: snapshots publicados ===");
    console.log(fmtModelMetrics(evaluatePredictions(production)));
    console.log("\n=== BACKTEST TEMPORAL: torneio ===");
    console.log(fmtModelMetrics(evaluatePredictions(buildLeakFreeBacktest(all))));
    break;
  }
  case "performance":
  case "desempenho":
  case "retrospectiva": {
    const { fmtPerformanceBoard, fmtTeamPerformance, loadPerformanceBoard, loadTeamReport, postPerformance } =
      await import("./teamperformance.ts");
    const send = rest.includes("--send");
    const q = rest.filter((r) => r !== "--send").join(" ").trim();
    if (send) {
      if (q) {
        const report = await loadTeamReport(q);
        if (!report) { console.error(`no team matching "${q}" in finished matches`); process.exitCode = 1; break; }
      }
      await postPerformance(q || undefined);
      console.log(q ? `Performance sent: ${q}` : "Performance board sent.");
      break;
    }
    if (q) {
      const report = await loadTeamReport(q);
      if (!report) { console.error(`no team matching "${q}" in finished matches`); process.exitCode = 1; break; }
      console.log(fmtTeamPerformance(report.performance, report.matches));
      break;
    }
    console.log(fmtPerformanceBoard(await loadPerformanceBoard()));
    break;
  }
  case "upsets":
  case "zebras":
  case "surpresas": {
    const { fmtTeamUpsets, fmtUpsetBoard, loadTeamUpsets, loadUpsets, postUpsets } = await import("./upsets.ts");
    const send = rest.includes("--send");
    const q = rest.filter((r) => r !== "--send").join(" ").trim();
    if (send) {
      try {
        await postUpsets(q || undefined);
        console.log(q ? `Upsets sent: ${q}` : "Upsets board sent.");
      } catch (err) {
        console.error((err as Error).message);
        process.exitCode = 1;
      }
      break;
    }
    if (q) {
      const report = await loadTeamUpsets(q);
      if (!report) { console.error(`no team matching "${q}" in finished matches`); process.exitCode = 1; break; }
      console.log(fmtTeamUpsets(report));
      break;
    }
    console.log(fmtUpsetBoard(await loadUpsets()));
    break;
  }
  case "2030":
  case "ciclo": {
    const { cycle2030, postCycle2030 } = await import("./cycle2030.ts");
    if (rest[0] === "--send") { await postCycle2030(); console.log("2030 cycle sent."); break; }
    console.log(await cycle2030());
    break;
  }
  case "brazil":
  case "brasil": {
    console.log(fmtBrazilMetrics(await brazilMetrics()));
    break;
  }
  case "status":
  case "ops":
  case "saude": {
    await checkSourceHealthAlerts(undefined, rest.includes("--send"));
    console.log(fmtOperationalStatus(await runtimeStatus()));
    break;
  }
  case "news":
  case "noticias": {
    const { fetchNews, fmtNews, postNews } = await import("./news.ts");
    const send = rest.includes("--send");
    const topicRaw = rest.find((r) => r !== "--send") ?? "selecao";
    if (!(topicRaw in TOPIC_CONFIG)) {
      console.error(`unknown news topic: ${topicRaw} (valid: ${Object.keys(TOPIC_CONFIG).join(", ")})`);
      process.exitCode = 1;
      break;
    }
    const topic = topicRaw as keyof typeof TOPIC_CONFIG;
    if (send) {
      await postNews(topic);
      console.log(`News sent: ${topic}`);
      break;
    }
    console.log(fmtNews(topic, await fetchNews(topic)));
    break;
  }
  case "table":
  case "league":
  case "liga": {
    const { fetchLeagueTable, fmtLeagueTable, postLeagueTable } = await import("./leagues.ts");
    const send = rest.includes("--send");
    const leagueRaw = rest.find((r) => r !== "--send") ?? "brasileirao";
    if (!(leagueRaw in LEAGUES_CONFIG)) {
      console.error(`unknown league: ${leagueRaw} (valid: ${Object.keys(LEAGUES_CONFIG).join(", ")})`);
      process.exitCode = 1;
      break;
    }
    const league = leagueRaw as keyof typeof LEAGUES_CONFIG;
    if (send) {
      await postLeagueTable(league);
      console.log(`League table sent: ${league}`);
      break;
    }
    console.log(fmtLeagueTable(await fetchLeagueTable(league)));
    break;
  }
  case "selecao":
  case "brasil-hub":
  case "hub": {
    const { fetchSelecaoData, fmtSelecaoHub, postSelecaoHub } = await import("./selecao.ts");
    if (rest[0] === "--send") {
      await postSelecaoHub();
      console.log("Selecao hub sent.");
      break;
    }
    console.log(fmtSelecaoHub(await fetchSelecaoData()));
    break;
  }
  default:
    console.error(`unknown command: ${cmd}`);
    console.error(USAGE);
    process.exitCode = 1;
}
