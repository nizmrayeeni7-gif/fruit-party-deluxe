// Sample players shown until real players exist. Replace this one file with real data later.

export type PlayerInfo = { id: string; name: string; hue: number };

/** The person playing on this device. */
export const YOU: PlayerInfo = { id: "you", name: "You", hue: 250 };

/** name, avatar colour, all-time gold won (sets the level) and gold won today on first open. */
const SAMPLES: (PlayerInfo & { total: number; today: number })[] = [
  { id: "p1", name: "Zara Khan", hue: 20, total: 5400, today: 1260 },
  { id: "p2", name: "Ali Raza", hue: 140, total: 3900, today: 940 },
  { id: "p3", name: "Noor Fatima", hue: 330, total: 2750, today: 715 },
  { id: "p4", name: "Hamza Malik", hue: 200, total: 1820, today: 480 },
  { id: "p5", name: "Ayesha Siddiqui", hue: 60, total: 1240, today: 310 },
  { id: "p6", name: "Bilal Ahmed", hue: 280, total: 760, today: 185 },
  { id: "p7", name: "Sana Mir", hue: 100, total: 420, today: 90 },
  { id: "p8", name: "Omar Farooq", hue: 0, total: 260, today: 45 },
  { id: "p9", name: "Hira Shah", hue: 170, total: 130, today: 0 },
  { id: "p10", name: "Usman Tariq", hue: 230, total: 60, today: 0 },
];

export const SAMPLE_PLAYERS: PlayerInfo[] = SAMPLES.map(({ id, name, hue }) => ({ id, name, hue }));

/** What the Ranking starts from the very first time the game is opened. */
export const SAMPLE_DAY = {
  today: Object.fromEntries(SAMPLES.filter((p) => p.today > 0).map((p) => [p.id, p.today])),
  total: Object.fromEntries(SAMPLES.map((p) => [p.id, p.total])),
};

const BY_ID = new Map([YOU, ...SAMPLE_PLAYERS].map((p) => [p.id, p]));

export function playerInfo(id: string): PlayerInfo {
  return BY_ID.get(id) ?? { id, name: "Player", hue: 300 };
}
