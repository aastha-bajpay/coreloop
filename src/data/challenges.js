export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function createRandomSeed() {
  const values = new Uint32Array(1);
  globalThis.crypto?.getRandomValues(values);
  return values[0] || (Date.now() >>> 0) || 1;
}

function dailySeed(date) {
  return Number(date.toISOString().slice(0, 10).replaceAll("-", "")) >>> 0;
}

const presetLayouts = [
  { stickerId: "lint", x: 0.3, y: 0.26, angle: 0 },
  { stickerId: "unit", x: 0.68, y: 0.39, angle: 0 },
  { stickerId: "cache", x: 0.35, y: 0.54, angle: 0 },
  { stickerId: "plank", x: 0.65, y: 0.68, angle: -0.22 }
];

export function getChallenges(date = new Date()) {
  const seed = dailySeed(date);
  const random = seededRandom(seed);
  const ids = ["lint", "unit", "lgtm", "cache", "merge", "flaky", "machine", "plank"];
  const dailyLayout = Array.from({ length: 7 }, (_, i) => ({
    stickerId: ids[Math.floor(random() * ids.length)],
    x: 0.18 + random() * 0.64,
    y: 0.22 + i * 0.09,
    angle: (random() - 0.5) * 0.5
  }));

  return [
    { id: "open", name: "Open Pipeline", description: "Start with an empty board.", seed: null, layout: [] },
    { id: "pinball", name: "Pinball Build", description: "A ready-made zig-zag of CI stickers.", seed: 20270101, layout: presetLayouts },
    { id: "daily", name: "Daily Drop", description: `Global daily layout · UTC ${date.toISOString().slice(0, 10)}`, seed, layout: dailyLayout }
  ];
}
