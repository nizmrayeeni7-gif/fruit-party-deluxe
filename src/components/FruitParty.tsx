import { useEffect, useRef, useState, type CSSProperties } from "react";

import apple from "@/assets/fruits/apple.webp";
import cherries from "@/assets/fruits/cherries.webp";
import grapes from "@/assets/fruits/grapes.webp";
import lemon from "@/assets/fruits/lemon.webp";
import mango from "@/assets/fruits/mango.webp";
import orange from "@/assets/fruits/orange.webp";
import strawberry from "@/assets/fruits/strawberry.webp";
import watermelon from "@/assets/fruits/watermelon.webp";
import {
  BET_AMOUNTS,
  FRUITS,
  GRID,
  MAX_FRUITS,
  RESULT_SECONDS,
  RING,
  SELECT_SECONDS,
  START_BALANCE,
  betBlock,
  payout,
  pickWinner,
  placeBet,
  spinSchedule,
  type BetAmount,
  type Bets,
  type FruitId,
} from "@/lib/fruit-party";

type Phase = "select" | "spin" | "result";

const IMAGES: Record<FruitId, string> = {
  apple,
  cherries,
  grapes,
  lemon,
  mango,
  orange,
  strawberry,
  watermelon,
};

const gold = (n: number) => n.toLocaleString("en-US");

// Segments a-g of a seven-segment digit.
const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgecd",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
};

const horizontal = (y: number) =>
  `9,${y} 13,${y - 4} 37,${y - 4} 41,${y} 37,${y + 4} 13,${y + 4}`;
const vertical = (x: number, y1: number, y2: number) =>
  `${x},${y1} ${x + 4},${y1 + 4} ${x + 4},${y2 - 4} ${x},${y2} ${x - 4},${y2 - 4} ${x - 4},${y1 + 4}`;

const SEGMENT_SHAPES: [string, string][] = [
  ["a", horizontal(6)],
  ["b", vertical(45, 8, 43)],
  ["c", vertical(45, 47, 82)],
  ["d", horizontal(84)],
  ["e", vertical(5, 47, 82)],
  ["f", vertical(5, 8, 43)],
  ["g", horizontal(45)],
];

function Digit({ char }: { char: string }) {
  const on = SEGMENTS[char] ?? "";
  return (
    <svg className="fp-digit" viewBox="0 0 50 90" aria-hidden="true">
      {SEGMENT_SHAPES.map(([name, points]) => (
        <polygon key={name} className="fp-seg" data-on={on.includes(name)} points={points} />
      ))}
    </svg>
  );
}

// Bulbs around the timer frame, as left/top percentages.
const BULBS: [number, number][] = [
  [8, 7],
  [36, 7],
  [64, 7],
  [92, 7],
  [94, 36],
  [94, 64],
  [92, 93],
  [64, 93],
  [36, 93],
  [8, 93],
  [6, 64],
  [6, 36],
];

export function FruitParty() {
  const [phase, setPhase] = useState<Phase>("select");
  const [round, setRound] = useState(1);
  const [seconds, setSeconds] = useState(SELECT_SECONDS);
  const [balance, setBalance] = useState(START_BALANCE);
  const [bets, setBets] = useState<Bets>({});
  const [amount, setAmount] = useState<BetAmount>(1);
  const [todayWin, setTodayWin] = useState(0);
  const [results, setResults] = useState<FruitId[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [winner, setWinner] = useState<FruitId | null>(null);
  const [lastWin, setLastWin] = useState(0);
  const [pops, setPops] = useState<Partial<Record<FruitId, number>>>({});
  const [warning, setWarning] = useState<string | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;

  // Selection countdown.
  useEffect(() => {
    if (phase !== "select") return;
    const deadline = Date.now() + SELECT_SECONDS * 1000;
    setSeconds(SELECT_SECONDS);
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) {
        clearInterval(id);
        setPhase("spin");
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase, round]);

  // Closing spin: the highlight slows down and stops on the winner.
  useEffect(() => {
    if (phase !== "spin") return;
    const won = pickWinner(Math.random());
    const stops = spinSchedule(Math.floor(Math.random() * RING.length), RING.indexOf(won));
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const stop = stops[i];
      if (!stop) return;
      setHighlight(stop.pos);
      i += 1;
      if (i < stops.length) {
        timer = setTimeout(step, stop.delay);
        return;
      }
      timer = setTimeout(() => {
        const prize = payout(betsRef.current, won);
        setWinner(won);
        setLastWin(prize);
        setBalance((b) => b + prize);
        setTodayWin((t) => t + prize);
        setResults((r) => [won, ...r].slice(0, 12));
        setPhase("result");
      }, 550);
    };
    step();
    return () => clearTimeout(timer);
  }, [phase]);

  // Result time, then the next round.
  useEffect(() => {
    if (phase !== "result") return;
    const deadline = Date.now() + RESULT_SECONDS * 1000;
    setSeconds(RESULT_SECONDS);
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) {
        clearInterval(id);
        setBets({});
        setWinner(null);
        setHighlight(null);
        setLastWin(0);
        setRound((r) => r + 1);
        setPhase("select");
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (!warning) return;
    const id = setTimeout(() => setWarning(null), 1600);
    return () => clearTimeout(id);
  }, [warning]);

  const bet = (fruit: FruitId) => {
    if (phase !== "select") return;
    const blocked = betBlock(balance, bets, fruit, amount);
    const next = placeBet(balance, bets, fruit, amount);
    if (blocked || !next) {
      setWarning(
        blocked === "fruits"
          ? `Maximum ${MAX_FRUITS} fruits allowed`
          : "Not enough gold for this bet",
      );
      return;
    }
    setWarning(null);
    setBalance(next.balance);
    setBets(next.bets);
    setPops((p) => ({ ...p, [fruit]: (p[fruit] ?? 0) + 1 }));
  };

  const digits =
    phase === "spin" ? "--" : String(Math.min(seconds, 99)).padStart(2, "0");
  const winnerInfo = winner ? FRUITS[winner] : null;

  const status =
    phase === "select"
      ? `Select Time: ${seconds}s`
      : phase === "spin"
        ? "Drawing the winner…"
        : winnerInfo
          ? `Winner: ${winnerInfo.name} · ${winnerInfo.multiplier} times`
          : "";

  let hint = "Select the quantity of golds > Select fruits";
  let tone = "info";
  if (warning) {
    hint = warning;
    tone = "warn";
  } else if (phase === "spin") {
    hint = "Bets are closed — good luck!";
  } else if (phase === "result") {
    if (lastWin > 0) {
      hint = `You won ${gold(lastWin)} gold!`;
      tone = "win";
    } else {
      hint = `Next round starts in ${seconds}s`;
    }
  }

  return (
    <main className="fp-stage">
      <div className="fp-panel">
        <h1 className="sr-only">Fruit Party</h1>
        <p className="fp-round">
          Round <b>{round}</b> of Today
        </p>

        <section className="fp-cabinet" aria-label="Fruit Party machine">
          <p className="fp-status" data-phase={phase} role="status">
            {status}
          </p>

          <div className="fp-board" data-phase={phase}>
            {GRID.map((id) => {
              if (!id) {
                return (
                  <div
                    key="timer"
                    className="fp-timer"
                    role="timer"
                    aria-label={phase === "spin" ? "Drawing" : `${seconds} seconds`}
                  >
                    {BULBS.map(([left, top]) => (
                      <span
                        key={`${left}-${top}`}
                        className="fp-bulb"
                        style={{ left: `${left}%`, top: `${top}%` }}
                      />
                    ))}
                    <div className="fp-screen">
                      <div
                        key={digits}
                        className={phase === "spin" ? "fp-digits" : "fp-digits fp-tick"}
                        data-idle={phase === "spin"}
                        data-urgent={phase === "select" && seconds <= 5}
                      >
                        <Digit char={digits.charAt(0)} />
                        <Digit char={digits.charAt(1)} />
                      </div>
                    </div>
                  </div>
                );
              }
              const fruit = FRUITS[id];
              const pos = RING.indexOf(id);
              const placed = bets[id] ?? 0;
              const isWinner = phase === "result" && winner === id;
              const popCount = pops[id] ?? 0;
              return (
                <button
                  key={id}
                  type="button"
                  className="fp-card"
                  style={{ "--pos": pos } as CSSProperties}
                  data-lit={phase === "spin" && highlight === pos}
                  data-winner={isWinner}
                  data-dim={phase === "result" && !isWinner}
                  data-bet={placed > 0}
                  disabled={phase !== "select"}
                  onClick={() => bet(id)}
                  aria-label={`${fruit.name}, ${fruit.multiplier} times${
                    placed > 0 ? `, your bet ${gold(placed)}` : ""
                  }`}
                >
                  {isWinner ? <span className="fp-rays" /> : null}
                  <span
                    key={popCount}
                    className={popCount > 0 ? "fp-card-inner fp-pop" : "fp-card-inner"}
                  >
                    <img
                      className="fp-fruit"
                      src={IMAGES[id]}
                      alt=""
                      width={256}
                      height={256}
                      draggable={false}
                    />
                    <span className="fp-mult">{fruit.multiplier} times</span>
                  </span>
                  {placed > 0 ? (
                    <span key={placed} className="fp-chip">
                      <span className="fp-coin" />
                      {gold(placed)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <p className="fp-hint" data-tone={tone} key={tone}>
            {hint}
          </p>

          <div className="fp-bets" role="group" aria-label="Bet amount">
            {BET_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                className="fp-bet"
                aria-pressed={amount === value}
                aria-label={`Bet ${value} gold`}
                onClick={() => setAmount(value)}
              >
                <span className="fp-bet-label">
                  <span className="fp-coin" />
                  <span>{value}</span>
                </span>
                <span className="fp-beam" />
                <span className="fp-push">
                  <span className="fp-push-base" />
                  <span className="fp-push-cap" />
                </span>
              </button>
            ))}
          </div>

          <div className="fp-wallet">
            <div className="fp-box">
              <div className="fp-box-label">Balance</div>
              <div className="fp-box-value" data-testid="balance">
                <span className="fp-coin" />
                {gold(balance)}
              </div>
            </div>
            <div className="fp-box">
              <div className="fp-box-label">Today's Winnings</div>
              <div
                key={todayWin}
                className={todayWin > 0 ? "fp-box-value fp-bump" : "fp-box-value"}
                data-testid="today-winnings"
              >
                <span className="fp-coin" />
                {gold(todayWin)}
              </div>
            </div>
          </div>
        </section>

        <div className="fp-results">
          <span className="fp-results-label">Results:</span>
          <div className="fp-results-list" data-testid="results">
            {results.length === 0 ? (
              <span className="fp-empty">First round in progress</span>
            ) : (
              results.map((id, index) => (
                <span
                  key={`${results.length - index}-${id}`}
                  className="fp-result"
                  data-new={index === 0}
                >
                  <img src={IMAGES[id]} alt={FRUITS[id].name} width={36} height={36} />
                  {index === 0 ? <span className="fp-new">New</span> : null}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
