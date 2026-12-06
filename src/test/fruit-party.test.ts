import { describe, expect, it } from "vitest";

import { FRUITS, RING, payout, pickWinner, placeBet, spinSchedule } from "@/lib/fruit-party";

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

  it("always picks one of the eight fruits", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999999, 1]) {
      expect(RING).toContain(pickWinner(r));
    }
  });

  it("ends the closing spin on the winner and slows down on the way", () => {
    const stops = spinSchedule(2, 6);
    expect(stops.at(-1)?.pos).toBe(6);
    expect(stops.at(-1)?.delay ?? 0).toBeGreaterThan(stops[0]?.delay ?? 0);
  });
});
