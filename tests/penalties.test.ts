import { expect, test } from "bun:test";
import type { WcEvent } from "../src/types.ts";
import { fmtPenalties, penaltyShootouts, shootoutRecords } from "../src/penalties.ts";

function event(partial: Partial<WcEvent> & Pick<WcEvent, "idEvent" | "dateEvent" | "strHomeTeam" | "strAwayTeam">): WcEvent {
  return {
    strEvent: `${partial.strHomeTeam} vs ${partial.strAwayTeam}`,
    strTimestamp: `${partial.dateEvent}T18:00:00Z`,
    strStatus: "PEN",
    strProgress: null,
    idHomeTeam: `home-${partial.idEvent}`,
    idAwayTeam: `away-${partial.idEvent}`,
    intHomeScore: "1",
    intAwayScore: "1",
    strVenue: "Estádio de Teste",
    strLeague: "World Cup",
    strStage: "Round of 16",
    ...partial,
  };
}

const shootouts = [
  event({
    idEvent: "m2",
    dateEvent: "2026-07-07",
    strHomeTeam: "Switzerland",
    strAwayTeam: "Colombia",
    strStage: "Round of 16",
    intHomeScore: "0",
    intAwayScore: "0",
    intHomePenaltyScore: "4",
    intAwayPenaltyScore: "3",
  }),
  event({
    idEvent: "m1",
    dateEvent: "2026-06-29",
    strHomeTeam: "Germany",
    strAwayTeam: "Paraguay",
    strStage: "Round of 32",
    intHomeScore: "1",
    intAwayScore: "1",
    intHomePenaltyScore: "3",
    intAwayPenaltyScore: "4",
  }),
];

test("penaltyShootouts: only finished, valid, decisive shootouts, oldest first", () => {
  const events: WcEvent[] = [
    ...shootouts,
    event({
      idEvent: "not-finished",
      dateEvent: "2026-07-08",
      strHomeTeam: "Brazil",
      strAwayTeam: "France",
      strStatus: "1H",
      intHomePenaltyScore: "1",
      intAwayPenaltyScore: "2",
    }),
    event({
      idEvent: "no-shootout",
      dateEvent: "2026-06-20",
      strHomeTeam: "Mexico",
      strAwayTeam: "Spain",
      intHomePenaltyScore: null,
      intAwayPenaltyScore: null,
    }),
    event({
      idEvent: "tied-invalid",
      dateEvent: "2026-07-01",
      strHomeTeam: "Japan",
      strAwayTeam: "Ghana",
      intHomePenaltyScore: "3",
      intAwayPenaltyScore: "3",
    }),
    event({
      idEvent: "non-numeric",
      dateEvent: "2026-07-02",
      strHomeTeam: "USA",
      strAwayTeam: "Canada",
      intHomePenaltyScore: "",
      intAwayPenaltyScore: "4",
    }),
  ];

  const list = penaltyShootouts(events);
  expect(list.map((s) => s.eventId)).toEqual(["m1", "m2"]);

  const germany = list[0]!;
  expect(germany.winner).toBe("Paraguay");
  expect(germany.loser).toBe("Germany");
  expect(germany.homePens).toBe(3);
  expect(germany.awayPens).toBe(4);
  expect(germany.penaltyGoals).toBe(7);
  expect(germany.margin).toBe(1);
  expect(germany.dateLabel).toBe("29/06");

  const swiss = list[1]!;
  expect(swiss.winner).toBe("Switzerland");
  expect(swiss.homeScore).toBe(0);
  expect(swiss.awayScore).toBe(0);
});

test("penaltyShootouts: empty list when no match went to penalties", () => {
  expect(penaltyShootouts([])).toEqual([]);
  expect(penaltyShootouts([event({ idEvent: "x", dateEvent: "2026-06-11", strHomeTeam: "A", strAwayTeam: "B" })])).toEqual([]);
});

test("shootoutRecords: aggregates wins, losses and penalties for/against", () => {
  const records = shootoutRecords(penaltyShootouts(shootouts));
  expect(records.map((r) => r.team)).toEqual(["Paraguay", "Switzerland", "Colombia", "Germany"]);

  const paraguay = records.find((r) => r.team === "Paraguay")!;
  expect(paraguay).toMatchObject({
    played: 1,
    wins: 1,
    losses: 0,
    penaltiesFor: 4,
    penaltiesAgainst: 3,
  });
  const germany = records.find((r) => r.team === "Germany")!;
  expect(germany).toMatchObject({
    played: 1,
    wins: 0,
    losses: 1,
    penaltiesFor: 3,
    penaltiesAgainst: 4,
  });
});

test("shootoutRecords: repeated shootouts accumulate per team", () => {
  const list = penaltyShootouts([
    event({
      idEvent: "a",
      dateEvent: "2026-06-29",
      strHomeTeam: "Paraguay",
      strAwayTeam: "Germany",
      intHomePenaltyScore: "4",
      intAwayPenaltyScore: "2",
    }),
    event({
      idEvent: "b",
      dateEvent: "2026-07-04",
      strHomeTeam: "Paraguay",
      strAwayTeam: "France",
      intHomePenaltyScore: "3",
      intAwayPenaltyScore: "5",
    }),
  ]);
  const paraguay = shootoutRecords(list).find((r) => r.team === "Paraguay")!;
  expect(paraguay).toMatchObject({
    played: 2,
    wins: 1,
    losses: 1,
    penaltiesFor: 7,
    penaltiesAgainst: 7,
  });
});

test("fmtPenalties: renders shootouts, summary and team campaign", () => {
  const list = penaltyShootouts(shootouts);
  const out = fmtPenalties(list);
  expect(out).toContain("DISPUTAS DE PÊNALTI");
  expect(out).toContain("2 decisões");
  expect(out).toContain("14 cobranças convertidas");
  expect(out).toContain("média 7,0 por disputa");
  expect(out).toContain("Germany 1 (3) × (4) 1");
  expect(out).toContain("*Paraguay*");
  expect(out).toContain("Round of 32");
  expect(out).toContain("29/06");
  expect(out).toContain("Campanha nas decisões");
  expect(out).toContain("Switzerland* — 1V · 0D");
  expect(out).toContain("saldo +1");
});

test("fmtPenalties: singular summary and empty state", () => {
  const out = fmtPenalties(penaltyShootouts([shootouts[0]!]));
  expect(out).toContain("1 decisão");
  expect(out).toContain("7 cobranças convertidas");
  expect(out).toContain("média 7,0 por disputa");

  expect(fmtPenalties([])).toContain("nenhuma decisão por pênaltis");
});
