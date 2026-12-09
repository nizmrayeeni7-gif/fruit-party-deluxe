// Fruit Party game rules. Pure functions only, so the screen and the tests share one source.

export type FruitId =
  | "orange"
  | "lemon"
  | "grapes"
  | "cherries"
  | "apple"
  | "watermelon"
  | "mango"
  | "strawberry";

export type Bets = Partial<Record<FruitId, number>>;

export const FRUITS: Record<FruitId, { name: string; multiplier: number }> = {
  orange: { name: "Orange", multiplier: 5 },
  lemon: { name: "Lemon", multiplier: 5 },
  grapes: { name: "Grapes", multiplier: 5 },
  apple: { name: "Apple", multiplier: 5 },
  strawberry: { name: "Strawberry", multiplier: 10 },
  mango: { name: "Mango", multiplier: 15 },
  watermelon: { name: "Watermelon", multiplier: 25 },
  cherries: { name: "Cherries", multiplier: 45 },
};

/** The 3 by 3 board, row by row; null is the timer in the centre. */
export const GRID: readonly (FruitId | null)[] = [
  "orange",
  "lemon",
  "grapes",
  "cherries",
  null,
  "apple",
  "watermelon",
  "mango",
  "strawberry",
];

/** The fruits in the order the light travels, clockwise from the top left. */
export const RING: readonly FruitId[] = [
  "orange",
  "lemon",
  "grapes",
  "apple",
  "strawberry",
  "mango",
  "watermelon",
  "cherries",
];

export const BET_AMOUNTS = [1, 10, 100, 1000] as const;
export type BetAmount = (typeof BET_AMOUNTS)[number];

/** Betting time, the draw countdown that follows it, and how long the winner popup stays. */
export const SELECT_SECONDS = 30;
export const DRAW_SECONDS = 10;
export const RESULT_SECONDS = 5;
export const START_BALANCE = 1000;

/** What a round pays: the amount placed on the winning fruit times its multiplier. */
export function payout(bets: Bets, winner: FruitId): number {
  return (bets[winner] ?? 0) * FRUITS[winner].multiplier;
}

/** The most different fruits one player can bet on in a round. */
export const MAX_FRUITS = 6;

export type BetBlock = "fruits" | "balance";

/** Why a bet is refused, or null when it is allowed. Adding to a fruit already bet on never counts as a new fruit. */
export function betBlock(
  balance: number,
  bets: Bets,
  fruit: FruitId,
  amount: number,
): BetBlock | null {
  const chosen = Object.values(bets).filter((placed) => (placed ?? 0) > 0).length;
  if (!((bets[fruit] ?? 0) > 0) && chosen >= MAX_FRUITS) return "fruits";
  if (amount <= 0 || amount > balance) return "balance";
  return null;
}

/** Takes the bet out of the balance, or returns null when the bet is refused. */
export function placeBet(
  balance: number,
  bets: Bets,
  fruit: FruitId,
  amount: number,
): { balance: number; bets: Bets } | null {
  if (betBlock(balance, bets, fruit, amount)) return null;
  return {
    balance: balance - amount,
    bets: { ...bets, [fruit]: (bets[fruit] ?? 0) + amount },
  };
}

/** Picks the winner from a number in [0, 1): the higher the multiplier, the rarer the fruit. */
export function pickWinner(rand: number): FruitId {
  const weights = RING.map((id) => 1 / FRUITS[id].multiplier);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let target = Math.min(Math.max(rand, 0), 0.999999) * total;
  for (let i = 0; i < RING.length; i++) {
    target -= weights[i] ?? 0;
    const id = RING[i];
    if (target < 0 && id) return id;
  }
  return "orange";
}

/**
 * Decides the round's winner before the draw starts.
 * Replace the body with a server-decided value when one exists.
 */
export function decideWinner(): FruitId {
  return pickWinner(Math.random());
}

/**
 * The hops of the draw light, planned backwards from the winner: each entry is the card the
 * light jumps to and the moment (ms from the draw start) it does. Fast laps first, then
 * slower and slower, the last three hops a tenth of the draw each, landing on the winner
 * exactly when the draw ends.
 */
export function drawSchedule(
  startPos: number,
  winnerPos: number,
  totalMs = DRAW_SECONDS * 1000,
): { pos: number; at: number }[] {
  const size = RING.length;
  const slow = [0.1, 0.1, 0.1].map((part) => part * totalMs);
  const ramp = Array.from({ length: 10 }, (_, i) => totalMs * 0.01 * 7.5 ** (i / 9));
  const tail = [...ramp, ...slow];
  const fastTime = totalMs - tail.reduce((sum, d) => sum + d, 0);
  let fast = Math.round(fastTime / (totalMs * 0.0072));
  const need = (((winnerPos - startPos) % size) + size) % size;
  fast += (((need - fast - tail.length) % size) + size) % size;
  const delays = [...Array.from({ length: fast }, () => fastTime / fast), ...tail];
  let at = 0;
  return delays.map((delay, i) => {
    at += delay;
    return {
      pos: (startPos + i + 1) % size,
      at: i === delays.length - 1 ? totalMs : Math.round(at),
    };
  });
}

/* ---------- ranking ---------- */

/** How many players the Ranking shows. */
export const RANKING_SIZE = 6;

/** Gold needed for level 2; every next level needs this much more than the one before. */
export const LEVEL_STEP = 100;

/** A player's level from the total gold they have won: Lv 1 from 0, Lv 2 at 100, Lv 3 at 300, Lv 4 at 600... */
export function levelFor(totalGold: number): number {
  let level = 1;
  while (totalGold >= (LEVEL_STEP * level * (level + 1)) / 2) level += 1;
  return level;
}

/** One day's winnings per player id, plus each player's all-time total (for the level). */
export type Day = {
  date: string;
  today: Record<string, number>;
  total: Record<string, number>;
};

/** The device's local calendar day, as YYYY-MM-DD. */
export function dayKey(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Milliseconds until the next 12:00 AM, device local time. */
export function msToMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

/**
 * The day to play on: the saved one when it is still today, an empty one (totals kept)
 * when the saved day is over, and the sample data when nothing was ever saved.
 */
export function openDay(stored: Day | null, today: string, seed: Pick<Day, "today" | "total">): Day {
  if (!stored) return { date: today, today: { ...seed.today }, total: { ...seed.total } };
  if (stored.date === today) return stored;
  return { date: today, today: {}, total: stored.total };
}

/** Adds a round's winnings to today's and all-time totals. */
export function addWins(day: Day, wins: Record<string, number>): Day {
  const today = { ...day.today };
  const total = { ...day.total };
  for (const [id, won] of Object.entries(wins)) {
    if (won <= 0) continue;
    today[id] = (today[id] ?? 0) + won;
    total[id] = (total[id] ?? 0) + won;
  }
  return { date: day.date, today, total };
}

const byGold = (wins: Record<string, number>, size: number) =>
  Object.entries(wins)
    .filter(([, won]) => won > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, size)
    .map(([id, won]) => ({ id, gold: won }));

/** The Ranking: players who won gold today, highest first. */
export function ranking(day: Day, size = RANKING_SIZE): { id: string; gold: number }[] {
  return byGold(day.today, size);
}

/** The biggest winners of one round, highest first. */
export function biggestWinners(wins: Record<string, number>, size = 3): { id: string; gold: number }[] {
  return byGold(wins, size);
}

/** A sample player's bets for a round: one to three fruits, small amounts. */
export function sampleBets(rand: () => number): Bets {
  const amounts = [2, 4, 10, 20, 40];
  const bets: Bets = {};
  const count = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const fruit = RING[Math.floor(rand() * RING.length)] ?? "orange";
    bets[fruit] = (bets[fruit] ?? 0) + (amounts[Math.floor(rand() * amounts.length)] ?? 2);
  }
  return bets;
}
