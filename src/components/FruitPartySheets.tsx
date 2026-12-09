import { Crown } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { IMAGES, gold } from "@/components/fruit-images";
import {
  FRUITS,
  RANKING_SIZE,
  levelFor,
  msToMidnight,
  ranking,
  type Day,
  type FruitId,
} from "@/lib/fruit-party";
import { playerInfo } from "@/lib/fruit-party-players";

/** Rolls a number up to its new value; drops are shown at once. */
export function useCountUp(value: number, ms = 800): number {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    const from = last.current;
    if (value <= from) {
      last.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const next = Math.round(from + (value - from) * (1 - (1 - k) ** 3));
      last.current = next;
      setShown(next);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** Counts up from 0 once its delay has passed. */
function Count({ to, delay = 0 }: { to: number; delay?: number }) {
  const [target, setTarget] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setTarget(to), delay);
    return () => clearTimeout(id);
  }, [to, delay]);
  return <>{gold(useCountUp(target))}</>;
}

function Avatar({ id }: { id: string }) {
  const info = playerInfo(id);
  return (
    <span className="fp-avatar" style={{ "--hue": info.hue } as CSSProperties} aria-hidden="true">
      {info.name.charAt(0)}
    </span>
  );
}

/** A bottom sheet that springs up over the dimmed game and slides down when closed. */
export function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setShown(true);
      return;
    }
    const id = setTimeout(() => setShown(false), 320);
    return () => clearTimeout(id);
  }, [open]);
  if (!shown && !open) return null;
  return (
    <div className="fp-sheet" data-open={open}>
      <button type="button" className="fp-sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div className="fp-sheet-panel" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

export type Outcome = "won" | "lost" | "none";

export function WinnerSheet({
  open,
  onClose,
  round,
  seconds,
  winner,
  outcome,
  prize,
  winners,
}: {
  open: boolean;
  onClose: () => void;
  round: number;
  seconds: number;
  winner: FruitId | null;
  outcome: Outcome;
  prize: number;
  winners: { id: string; gold: number }[];
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Round result">
      {winner ? (
        <div className="fp-result-sheet">
          <div className="fp-sheet-head">
            <p className="fp-sheet-title">
              Round <b>{round}</b> of Today
            </p>
            <span className="fp-sheet-clock">{seconds}s</span>
          </div>

          <div className="fp-hero">
            <span className="fp-hero-rays" />
            <span className="fp-hero-glow" />
            <span className="fp-hero-pop">
              <img
                className="fp-hero-fruit"
                src={IMAGES[winner]}
                alt={FRUITS[winner].name}
                width={256}
                height={256}
              />
            </span>
            {outcome === "won" ? (
              <span className="fp-fly" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className="fp-coin" style={{ "--i": n } as CSSProperties} />
                ))}
              </span>
            ) : null}
          </div>

          <p className="fp-outcome" data-outcome={outcome} data-testid="outcome">
            {outcome === "won" ? (
              <>
                You won <span className="fp-coin" /> <Count to={prize} delay={350} />
              </>
            ) : outcome === "lost" ? (
              "Better luck next round"
            ) : (
              "You didn't participate in this round"
            )}
          </p>

          <div className="fp-divider">
            <span>Biggest Winners of This Round</span>
          </div>

          {winners.length === 0 ? (
            <p className="fp-sheet-empty">Nobody won this round</p>
          ) : (
            <ol className="fp-podium">
              {winners.map((row, index) => (
                <li
                  key={row.id}
                  className="fp-podium-item"
                  style={{ animationDelay: `${300 + index * 120}ms` }}
                >
                  <span className="fp-podium-face">
                    <Avatar id={row.id} />
                    <span className="fp-medal" data-rank={index + 1}>
                      {index + 1}
                    </span>
                  </span>
                  <span className="fp-podium-name">{playerInfo(row.id).name}</span>
                  <span className="fp-gold-line">
                    <span className="fp-coin" />
                    <Count to={row.gold} delay={300 + index * 120} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(total / 3600))}:${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
};

function RankingList({ day }: { day: Day }) {
  const [left, setLeft] = useState(() => msToMidnight(new Date()));
  useEffect(() => {
    const id = setInterval(() => setLeft(msToMidnight(new Date())), 1000);
    return () => clearInterval(id);
  }, []);
  const rows = ranking(day);
  return (
    <div className="fp-ranking">
      <div className="fp-sheet-head">
        <h2 className="fp-sheet-title">Ranking</h2>
        <span className="fp-sheet-clock" data-testid="reset-clock">
          Resets in {clock(left)}
        </span>
      </div>
      {/* keyed by the date, so a midnight reset fades the new, empty list in */}
      <ol
        key={day.date}
        className="fp-rank-list"
        style={{ "--rows": RANKING_SIZE } as CSSProperties}
        data-testid="ranking"
      >
        {rows.length === 0 ? (
          <li className="fp-sheet-empty">No winners yet today. Play a round to get on the list.</li>
        ) : (
          rows.map((row, index) => {
            const info = playerInfo(row.id);
            return (
              <li
                key={row.id}
                className="fp-rank-slot"
                style={{ "--row": index } as CSSProperties}
                aria-label={`${index + 1}. ${info.name}`}
              >
                <div
                  className="fp-rank-row"
                  data-top={index === 0}
                  style={{ animationDelay: `${index * 80}ms` }}
                >
                  <span className="fp-medal" data-rank={index + 1}>
                    {index + 1}
                  </span>
                  <span className="fp-rank-face">
                    <Avatar id={row.id} />
                    {index === 0 ? <Crown className="fp-crown" aria-hidden="true" /> : null}
                  </span>
                  <span className="fp-rank-name">{info.name}</span>
                  <span className="fp-level">Lv {levelFor(day.total[row.id] ?? 0)}</span>
                  <span className="fp-gold-line">
                    <span className="fp-coin" />
                    <Count to={row.gold} delay={index * 80} />
                  </span>
                </div>
              </li>
            );
          })
        )}
      </ol>
    </div>
  );
}

export function RankingSheet({
  open,
  onClose,
  day,
}: {
  open: boolean;
  onClose: () => void;
  day: Day | null;
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Ranking">
      {day ? <RankingList day={day} /> : null}
    </Sheet>
  );
}

export function HistorySheet({
  open,
  onClose,
  results,
}: {
  open: boolean;
  onClose: () => void;
  results: FruitId[];
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Round history">
      <div className="fp-sheet-head">
        <h2 className="fp-sheet-title">Round history</h2>
      </div>
      {results.length === 0 ? (
        <p className="fp-sheet-empty">No rounds finished yet</p>
      ) : (
        <ol className="fp-history">
          {results.map((id, index) => (
            <li key={`${results.length - index}-${id}`}>
              <img src={IMAGES[id]} alt="" width={36} height={36} />
              <span>{FRUITS[id].name}</span>
              <b>{FRUITS[id].multiplier} times</b>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}

export function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="How to play">
      <div className="fp-sheet-head">
        <h2 className="fp-sheet-title">How to play</h2>
      </div>
      <ol className="fp-help">
        <li>Pick a gold amount: 1, 10, 100 or 1000.</li>
        <li>Tap fruits to bet during the 30 second Select Time. You can bet on up to 6 fruits.</li>
        <li>The light then hops around the cards for 10 seconds and stops on the winner.</li>
        <li>You win your bet on that fruit times its multiplier.</li>
      </ol>
    </Sheet>
  );
}
