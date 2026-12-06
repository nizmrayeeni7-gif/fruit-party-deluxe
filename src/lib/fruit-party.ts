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

export const SELECT_SECONDS = 20;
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

/** The stops of the closing spin: fast at first, slowing down, ending on the winner. */
export function spinSchedule(
  startPos: number,
  winnerPos: number,
  laps = 3,
): { pos: number; delay: number }[] {
  const size = RING.length;
  const steps = laps * size + ((winnerPos - startPos + size) % size);
  const out: { pos: number; delay: number }[] = [];
  for (let i = 1; i <= steps; i++) {
    out.push({ pos: (startPos + i) % size, delay: Math.round(55 + 420 * (i / steps) ** 3) });
  }
  return out;
}
