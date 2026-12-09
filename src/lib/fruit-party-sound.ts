// Browser-only: soft tick and click sounds. Call unlockSound() from a tap first.
let ctx: AudioContext | null = null;

export function unlockSound(): void {
  if (!ctx && typeof window !== "undefined" && "AudioContext" in window) ctx = new AudioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

function blip(frequency: number, seconds: number, volume: number): void {
  if (!ctx || ctx.state !== "running") return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

/** The countdown tick of the last seconds. */
export const playTick = () => blip(880, 0.09, 0.05);
/** The click of the draw light hopping to the next card. */
export const playClick = () => blip(1500, 0.045, 0.035);
