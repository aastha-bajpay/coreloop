const MAX_REPLAY_LENGTH = 24000;
const MAX_ACTIONS = 2500;
const STICKER_IDS = new Set(["lint", "unit", "lgtm", "cache", "merge", "flaky", "machine", "plank"]);
const CHALLENGE_IDS = new Set(["open", "pinball", "daily"]);

function validPosition(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isValidReplay(replay) {
  if (!replay || typeof replay !== "object" || replay.version !== 1) return false;
  if (!Number.isInteger(replay.seed) || replay.seed < 0 || replay.seed > 0xffffffff) return false;
  if (!CHALLENGE_IDS.has(replay.challengeId)) return false;
  if (!replay.viewport || !Number.isFinite(replay.viewport.width) || !Number.isFinite(replay.viewport.height) ||
    replay.viewport.width < 320 || replay.viewport.width > 3000 || replay.viewport.height < 320 || replay.viewport.height > 3000) return false;
  if (!Array.isArray(replay.layout) || replay.layout.length > 32) return false;
  if (!replay.layout.every((item) => item && STICKER_IDS.has(item.stickerId) && validPosition(item.x) && validPosition(item.y) && Number.isFinite(item.angle) && Math.abs(item.angle) <= 1.3)) return false;
  if (!Array.isArray(replay.actions) || replay.actions.length > MAX_ACTIONS) return false;

  let previousFrame = -1;
  return replay.actions.every((action) => {
    if (!action || !Number.isInteger(action.frame) || action.frame < previousFrame || action.frame > 3600) return false;
    previousFrame = action.frame;
    if (action.type === "place") {
      return STICKER_IDS.has(action.stickerId) && validPosition(action.x) && validPosition(action.y) && Number.isFinite(action.angle) && Math.abs(action.angle) <= 1.3;
    }
    return action.type === "move" && Number.isInteger(action.obstacleIndex) &&
      action.obstacleIndex >= 0 && action.obstacleIndex < 32 && validPosition(action.x) && validPosition(action.y);
  });
}

export function encodeReplay(replay) {
  if (!isValidReplay(replay)) throw new Error("Replay data is invalid.");
  const clean = {
    version: 1,
    seed: replay.seed,
    challengeId: replay.challengeId,
    viewport: { width: replay.viewport.width, height: replay.viewport.height },
    layout: replay.layout.map(({ stickerId, x, y, angle }) => ({ stickerId, x, y, angle })),
    actions: replay.actions.map((action) => action.type === "place"
      ? { type: action.type, frame: action.frame, stickerId: action.stickerId, x: action.x, y: action.y, angle: action.angle }
      : { type: action.type, frame: action.frame, obstacleIndex: action.obstacleIndex, x: action.x, y: action.y })
  };
  const encoded = btoa(JSON.stringify(clean)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  if (encoded.length > MAX_REPLAY_LENGTH) throw new Error("This run is too long to share as a replay.");
  return encoded;
}

export function decodeReplay(encoded) {
  if (typeof encoded !== "string" || !encoded.length || encoded.length > MAX_REPLAY_LENGTH || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error("This replay link is invalid.");
  }
  let replay;
  try {
    const base64 = encoded.replaceAll("-", "+").replaceAll("_", "/");
    replay = JSON.parse(atob(base64 + "=".repeat((4 - base64.length % 4) % 4)));
  } catch {
    throw new Error("This replay link is invalid.");
  }
  if (!isValidReplay(replay)) throw new Error("This replay link contains unsupported game data.");
  return replay;
}

export function replayUrl(replay, currentUrl = globalThis.location.href) {
  const url = new URL(currentUrl);
  url.search = "";
  url.searchParams.set("replay", encodeReplay(replay));
  return url.href;
}
