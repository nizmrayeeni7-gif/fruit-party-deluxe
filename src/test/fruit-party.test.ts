import { describe, expect, it } from "vitest";

import {
  DRAW_SECONDS,
  FRUITS,
  RESULT_SECONDS,
  RING,
  SELECT_SECONDS,
  addWins,
  betBlock,
  biggestWinners,
  dayKey,
  drawSchedule,
  levelFor,
  msToMidnight,
  openDay,
  payout,
  pickWinner,
  placeBet,
  ranking,
} from "@/lib/fruit-party";

describe("Fruit Party rules", () => {
  it("uses the multipliers 5, 10, 15, 25 and 45", () => {
    expect(FRUITS.orange.multiplier).toBe(5);
    expect(FRUITS.strawberry.multiplier).toBe(10);
    expect(FRUITS.mango.multiplier).toBe(15);
    expect(FRUITS.watermelon.multiplier).toBe(25);
    expect(FRUITS.cherries.multiplier).toBe(45);
  });

  it("pays the bet on the winning fruit times its multiplier and nothing for the rest", () => {
    const bets = { cherries: 10, lemon: 100 };
    expect(payout(bets, "cherries")).toBe(450);
    expect(payout(bets, "lemon")).toBe(500);
    expect(payout(bets, "mango")).toBe(0);
  });

  it("takes a bet out of the balance and adds it to that fruit", () => {
    const first = placeBet(1000, {}, "mango", 100);
    expect(first).toEqual({ balance: 900, bets: { mango: 100 } });
    const second = placeBet(900, { mango: 100 }, "mango", 10);
    expect(second).toEqual({ balance: 890, bets: { mango: 110 } });
  });

  it("refuses a bet larger than the balance", () => {
    expect(placeBet(5, {}, "apple", 10)).toBeNull();
  });

  it("allows bets on at most 6 different fruits in a round", () => {
    const six = { orange: 1, lemon: 1, grapes: 1, apple: 1, mango: 1, cherries: 1 };
    expect(betBlock(1000, six, "watermelon", 1)).toBe("fruits");
    expect(placeBet(1000, six, "watermelon", 1)).toBeNull();
    const five = { orange: 1, lemon: 1, grapes: 1, apple: 1, mango: 1 };
    expect(placeBet(1000, five, "cherries", 10)?.bets.cherries).toBe(10);
  });

  it("still adds more gold to a fruit already chosen once 6 fruits are picked", () => {
    const six = { orange: 1, lemon: 1, grapes: 1, apple: 1, mango: 1, cherries: 1 };
    expect(betBlock(1000, six, "mango", 100)).toBeNull();
    expect(placeBet(1000, six, "mango", 100)).toEqual({
      balance: 900,
      bets: { ...six, mango: 101 },
    });
  });

  it("always picks one of the eight fruits", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999999, 1]) {
      expect(RING).toContain(pickWinner(r));
    }
  });

  it("gives 30 seconds to bet, 10 seconds to draw and 5 seconds of result", () => {
    expect(SELECT_SECONDS).toBe(30);
    expect(DRAW_SECONDS).toBe(10);
    expect(RESULT_SECONDS).toBe(5);
  });

  it("lands the draw light on the winner exactly when the 10 seconds end", () => {
    for (let start = 0; start < RING.length; start++) {
      for (let winner = 0; winner < RING.length; winner++) {
        const hops = drawSchedule(start, winner);
        expect(hops.at(-1)).toEqual({ pos: winner, at: 10000 });
      }
    }
  });

  it("hops clockwise one card at a time: fast laps first, the last 3 hops about a second each", () => {
    const hops = drawSchedule(2, 6);
    hops.forEach((hop, i) => expect(hop.pos).toBe((2 + i + 1) % RING.length));
    const gaps = hops.map((hop, i) => hop.at - (hops[i - 1]?.at ?? 0));
    expect(gaps.slice(-3).every((gap) => Math.abs(gap - 1000) <= 1)).toBe(true);
    const early = hops.filter((hop) => hop.at <= 3500);
    expect(early.length).toBeGreaterThanOrEqual(3 * RING.length);
    for (let i = early.length; i < gaps.length; i++) {
      expect(gaps[i] ?? 0).toBeGreaterThanOrEqual((gaps[i - 1] ?? 0) - 1);
    }
  });

  it("starts at Lv 1 and asks for more gold at every next level", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(99)).toBe(1);
    expect(levelFor(100)).toBe(2);
    expect(levelFor(299)).toBe(2);
    expect(levelFor(300)).toBe(3);
    expect(levelFor(600)).toBe(4);
  });

  it("ranks exactly 6 players by the gold they won today, highest first", () => {
    const day = {
      date: "2026-12-09",
      today: { a: 50, b: 900, c: 0, d: 300, e: 10, f: 700, g: 20, h: 5 },
      total: {},
    };
    expect(ranking(day).map((row) => row.id)).toEqual(["b", "f", "d", "a", "g", "e"]);
  });

  it("names the 3 biggest winners of a round", () => {
    expect(biggestWinners({ a: 20, b: 200, c: 0, d: 100, e: 5 })).toEqual([
      { id: "b", gold: 200 },
      { id: "d", gold: 100 },
      { id: "a", gold: 20 },
    ]);
  });

  it("empties the ranking at midnight and keeps all-time totals", () => {
    const seed = { today: { a: 5 }, total: { a: 50 } };
    const yesterday = { date: "2026-12-08", today: { a: 400 }, total: { a: 900 } };
    expect(openDay(yesterday, "2026-12-08", seed)).toBe(yesterday);
    const fresh = openDay(yesterday, "2026-12-09", seed);
    expect(fresh).toEqual({ date: "2026-12-09", today: {}, total: { a: 900 } });
    expect(ranking(fresh)).toEqual([]);
    expect(ranking(addWins(fresh, { b: 45, a: 0 }))).toEqual([{ id: "b", gold: 45 }]);
    expect(openDay(null, "2026-12-09", seed).today).toEqual({ a: 5 });
  });

  it("resets at 12:00 AM device local time", () => {
    const late = new Date(2026, 11, 8, 23, 59, 30);
    expect(dayKey(late)).toBe("2026-12-08");
    expect(msToMidnight(late)).toBe(30000);
    expect(dayKey(new Date(2026, 11, 9, 0, 0, 0))).toBe("2026-12-09");
  });
});
