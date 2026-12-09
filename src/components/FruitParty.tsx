import { ChartNoAxesColumn, CircleHelp, History, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { IMAGES, gold } from "@/components/fruit-images";
import {
  HelpSheet,
  HistorySheet,
  RankingSheet,
  WinnerSheet,
  useCountUp,
  type Outcome,
} from "@/components/FruitPartySheets";
import {
  BET_AMOUNTS,
  DRAW_SECONDS,
  FRUITS,
  GRID,
  MAX_FRUITS,
  RESULT_SECONDS,
  RING,
  SELECT_SECONDS,
  START_BALANCE,
  addWins,
  betBlock,
  biggestWinners,
  dayKey,
  decideWinner,
  drawSchedule,
  openDay,
  payout,
  placeBet,
  sampleBets,
  type BetAmount,
  type Bets,
  type Day,
  type FruitId,
} from "@/lib/fruit-party";
import { SAMPLE_DAY, SAMPLE_PLAYERS, YOU } from "@/lib/fruit-party-players";
import { playClick, playTick, unlockSound } from "@/lib/fruit-party-sound";
import { loadDay, saveDay } from "@/lib/fruit-party-store";

type Phase = "select" | "draw" | "result";
type Panel = "ranking" | "history" | "help";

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
  const [day, setDay] = useState<Day | null>(null);
  const [results, setResults] = useState<FruitId[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [winner, setWinner] = useState<FruitId | null>(null);
  const [lastWin, setLastWin] = useState(0);
  const [roundWinners, setRoundWinners] = useState<{ id: string; gold: number }[]>([]);
  const [popup, setPopup] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [pops, setPops] = useState<Partial<Record<FruitId, number>>>({});
  const [warning, setWarning] = useState<string | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  // The round's outcome, decided before the draw starts.
  const drawn = useRef<{ winner: FruitId; sampleWins: Record<string, number> } | null>(null);

  // Today's ranking: loaded from this device, emptied when the date changes (12:00 AM local).
  useEffect(() => {
    setDay(openDay(loadDay(), dayKey(new Date()), SAMPLE_DAY));
    const id = setInterval(() => {
      const today = dayKey(new Date());
      setDay((d) => (d && d.date !== today ? openDay(d, today, SAMPLE_DAY) : d));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (day) saveDay(day);
  }, [day]);

  // Betting countdown.
  useEffect(() => {
    if (phase !== "select") return;
    const deadline = Date.now() + SELECT_SECONDS * 1000;
    setSeconds(SELECT_SECONDS);
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) {
        clearInterval(id);
        setPhase("draw");
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase, round]);

  // Soft tick in the last 5 seconds of betting.
  useEffect(() => {
    if (phase === "select" && seconds > 0 && seconds <= 5) playTick();
  }, [phase, seconds]);

  // Draw: the light hops clockwise, slowing down, and lands on the winner when the countdown hits 00.
  useEffect(() => {
    if (phase !== "draw") return;
    const won = decideWinner();
    const sampleWins: Record<string, number> = {};
    for (const player of SAMPLE_PLAYERS) {
      sampleWins[player.id] = payout(sampleBets(Math.random), won);
    }
    drawn.current = { winner: won, sampleWins };

    const start = Math.floor(Math.random() * RING.length);
    const hops = drawSchedule(start, RING.indexOf(won));
    const t0 = performance.now();
    const total = DRAW_SECONDS * 1000;
    setLit(start);
    setSeconds(DRAW_SECONDS);
    const countdown = setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((total - (performance.now() - t0)) / 1000)));
    }, 200);

    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const hop = hops[i];
      if (!hop) {
        setSeconds(0);
        setWinner(won);
        setPhase("result");
        return;
      }
      timer = setTimeout(
        () => {
          setLit(hop.pos);
          playClick();
          i += 1;
          next();
        },
        Math.max(0, hop.at - (performance.now() - t0)),
      );
    };
    next();
    return () => {
      clearTimeout(timer);
      clearInterval(countdown);
    };
  }, [phase]);

  // Result: winner card, then the popup with the payout, then the next round.
  useEffect(() => {
    if (phase !== "result" || !drawn.current) return;
    const { winner: won, sampleWins } = drawn.current;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let countdown: ReturnType<typeof setInterval> | undefined;
    timers.push(
      setTimeout(() => {
        const prize = payout(betsRef.current, won);
        const wins = prize > 0 ? { ...sampleWins, [YOU.id]: prize } : sampleWins;
        setLastWin(prize);
        setBalance((b) => b + prize);
        setRoundWinners(biggestWinners(wins));
        setDay((d) => (d ? addWins(d, wins) : d));
        setPopup(true);
        const deadline = Date.now() + RESULT_SECONDS * 1000;
        setSeconds(RESULT_SECONDS);
        countdown = setInterval(() => {
          const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
          setSeconds(left);
          if (left > 0) return;
          clearInterval(countdown);
          setPopup(false);
          setResults((r) => [won, ...r].slice(0, 12));
          timers.push(
            setTimeout(() => {
              setBets({});
              setWinner(null);
              setLit(null);
              setLastWin(0);
              setRound((r) => r + 1);
              setPhase("select");
            }, 700),
          );
        }, 200);
      }, 900),
    );
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(countdown);
    };
  }, [phase]);

  useEffect(() => {
    if (!warning) return;
    const id = setTimeout(() => setWarning(null), 1600);
    return () => clearTimeout(id);
  }, [warning]);

  const bet = (fruit: FruitId) => {
    if (phase !== "select") return;
    unlockSound();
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

  const todayWin = day?.today[YOU.id] ?? 0;
  const shownBalance = useCountUp(balance);
  const shownTodayWin = useCountUp(todayWin);
  const participated = Object.keys(bets).length > 0;
  const outcome: Outcome = lastWin > 0 ? "won" : participated ? "lost" : "none";
  const urgent = phase === "select" && seconds <= 5;

  const digits = String(Math.min(seconds, 99)).padStart(2, "0");
  const winnerInfo = winner ? FRUITS[winner] : null;

  const status =
    phase === "select"
      ? `Select Time: ${seconds}s`
      : phase === "draw"
        ? `Drawing: ${seconds}s`
        : winnerInfo
          ? `Winner: ${winnerInfo.name} · ${winnerInfo.multiplier} times`
          : "";

  let hint = "Select the quantity of golds > Select fruits";
  let tone = "info";
  if (warning) {
    hint = warning;
    tone = "warn";
  } else if (phase === "draw") {
    hint = "Bets are locked — good luck!";
  } else if (phase === "result" && lastWin > 0) {
    hint = `You won ${gold(lastWin)} gold!`;
    tone = "win";
  }

  return (
    <main className="fp-stage">
      <div className="fp-panel">
        <h1 className="sr-only">Fruit Party</h1>
        <header className="fp-top">
          <button
            type="button"
            className="fp-icon"
            aria-label="Close"
            onClick={() => window.history.back()}
          >
            <X aria-hidden="true" />
          </button>
          <p className="fp-round">
            Round <b>{round}</b> of Today
          </p>
          <div className="fp-top-actions">
            <button
              type="button"
              className="fp-icon"
              aria-label="Round history"
              onClick={() => setPanel("history")}
            >
              <History aria-hidden="true" />
            </button>
            <button
              type="button"
              className="fp-icon"
              aria-label="How to play"
              onClick={() => setPanel("help")}
            >
              <CircleHelp aria-hidden="true" />
            </button>
          </div>
        </header>

        <button type="button" className="fp-rank-tab" onClick={() => setPanel("ranking")}>
          <ChartNoAxesColumn aria-hidden="true" />
          Ranking
        </button>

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
                    data-urgent={urgent}
                    aria-label={`${seconds} seconds`}
                  >
                    {BULBS.map(([left, top]) => (
                      <span
                        key={`${left}-${top}`}
                        className="fp-bulb"
                        style={{ left: `${left}%`, top: `${top}%` }}
                      />
                    ))}
                    <div className="fp-screen">
                      <div key={digits} className="fp-digits fp-tick" data-urgent={urgent}>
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
                  data-lit={phase === "draw" && lit === pos}
                  data-winner={isWinner}
                  data-dim={phase === "result" && !isWinner}
                  data-bet={placed > 0}
                  disabled={phase !== "select"}
                  onClick={() => bet(id)}
                  aria-label={`${fruit.name}, ${fruit.multiplier} times${
                    placed > 0 ? `, your bet ${gold(placed)}` : ""
                  }`}
                >
                  {isWinner ? (
                    <>
                      <span className="fp-rays" />
                      <span className="fp-burst" aria-hidden="true">
                        {Array.from({ length: 12 }, (_, n) => (
                          <i key={n} style={{ "--i": n } as CSSProperties} />
                        ))}
                      </span>
                      <span className="fp-sparkles" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    </>
                  ) : null}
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
                  <span className="fp-light" />
                  {phase === "draw" ? <span className="fp-lock">Locked</span> : null}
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
                onClick={() => {
                  unlockSound();
                  setAmount(value);
                }}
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
                {gold(shownBalance)}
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
                {gold(shownTodayWin)}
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

      <WinnerSheet
        open={popup}
        onClose={() => setPopup(false)}
        round={round}
        seconds={seconds}
        winner={winner}
        outcome={outcome}
        prize={lastWin}
        winners={roundWinners}
      />
      <RankingSheet open={panel === "ranking"} onClose={() => setPanel(null)} day={day} />
      <HistorySheet open={panel === "history"} onClose={() => setPanel(null)} results={results} />
      <HelpSheet open={panel === "help"} onClose={() => setPanel(null)} />
    </main>
  );
}
