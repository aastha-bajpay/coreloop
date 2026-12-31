import { stickers } from "../data/stickers.js";
import { createRandomSeed, seededRandom } from "../data/challenges.js";

const byId = Object.fromEntries(stickers.map((sticker) => [sticker.id, sticker]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const stepSize = 1 / 60;
const maxRunFrames = 3600;
const maxReplayActions = 2500;

export function createGame(canvas, { onBounce, onDeploy, onTime, onEnd, onChallenge, initialChallenge, replay }) {
  const ctx = canvas.getContext("2d");
  const marbles = [];
  const obstacles = [];
  const ripples = [];
  let width = 0;
  let height = 0;
  let displayWidth = 0;
  let displayHeight = 0;
  let displayScale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dpr = 1;
  let selected = "lint";
  let deployed = 0;
  let elapsed = 0;
  let ended = false;
  let started = false;
  let replayMode = false;
  let replayOverflow = false;
  let replayActionIndex = 0;
  let tick = 0;
  let accumulator = 0;
  let lastFrame = performance.now();
  let pointer = null;
  let dragged = null;
  let seed = 0;
  let random = Math.random;
  let currentChallenge = initialChallenge;
  let initialLayout = [];
  let recordedActions = [];
  let playback = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    displayWidth = rect.width;
    displayHeight = rect.height;
    if (!replayMode || !playback?.viewport) {
      width = displayWidth;
      height = displayHeight;
    }
    canvas.width = Math.round(displayWidth * dpr);
    canvas.height = Math.round(displayHeight * dpr);
    displayScale = Math.min(displayWidth / width, displayHeight / height);
    offsetX = (displayWidth - width * displayScale) / 2;
    offsetY = (displayHeight - height * displayScale) / 2;
    ctx.setTransform(dpr * displayScale, 0, 0, dpr * displayScale, dpr * offsetX, dpr * offsetY);
  }

  function worldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / displayScale,
      y: (clientY - rect.top - offsetY) / displayScale
    };
  }

  function point(event) {
    return worldPoint(event.clientX, event.clientY);
  }

  function normalize(x, y) {
    return { x: clamp(x / width, 0, 1), y: clamp(y / height, 0, 1) };
  }

  function addObstacle(stickerId, x, y, angle = 0) {
    const sticker = byId[stickerId];
    if (!sticker) return null;
    const item = {
      ...sticker,
      x: clamp(x, 20, width - 20),
      y: clamp(y, 55, height - 75),
      angle,
      radius: sticker.kind === "plank" ? undefined : 15,
      length: sticker.kind === "plank" ? 94 : undefined,
      width: sticker.kind === "plank" ? 13 : undefined,
      spring: 0
    };
    obstacles.push(item);
    return item;
  }

  function recordAction(action) {
    if (replayMode) return;
    if (recordedActions.length >= maxReplayActions) {
      replayOverflow = true;
      return;
    }
    recordedActions.push({ frame: Math.min(tick + 1, maxRunFrames), ...action });
  }

  function place(x, y, id = selected, angle = (id === "plank" ? (Math.random() - 0.5) * 0.64 : 0)) {
    if (!started || ended || replayMode) return;
    if (y < 55 || y > height - 75 || x < 20 || x > width - 20) return;
    const item = addObstacle(id, x, y, angle);
    if (item) {
      const position = normalize(item.x, item.y);
      recordAction({ type: "place", stickerId: id, ...position, angle });
    }
  }

  function moveObstacle(item, x, y) {
    item.x = clamp(x, 20, width - 20);
    item.y = clamp(y, 55, height - 75);
    const position = normalize(item.x, item.y);
    recordAction({ type: "move", obstacleIndex: obstacles.indexOf(item), ...position });
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!started || ended || replayMode) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = point(event);
    dragged = obstacles.find((item) => Math.hypot(item.x - pointer.x, item.y - pointer.y) < (item.radius || item.length / 2));
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!pointer || ended || replayMode) return;
    const next = point(event);
    if (dragged) moveObstacle(dragged, next.x, next.y);
    else place(next.x, next.y);
    pointer = null;
    dragged = null;
  });
  canvas.addEventListener("pointercancel", () => {
    pointer = null;
    dragged = null;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointer && dragged && !replayMode) {
      const next = point(event);
      moveObstacle(dragged, next.x, next.y);
    }
  });
  window.addEventListener("resize", resize);
  resize();

  function captureLayout() {
    return obstacles.map((item) => {
      const position = normalize(item.x, item.y);
      return { stickerId: item.id, ...position, angle: item.angle };
    });
  }

  function prepareRun(options = {}) {
    const replayInput = options.replay || null;
    seed = replayInput?.seed ?? options.seed ?? currentChallenge.seed ?? createRandomSeed();
    random = seededRandom(seed);
    replayMode = Boolean(replayInput);
    replayOverflow = false;
    playback = replayInput;
    replayActionIndex = 0;
    width = replayInput?.viewport?.width ?? displayWidth;
    height = replayInput?.viewport?.height ?? displayHeight;
    resize();
    recordedActions = [];
    obstacles.length = 0;
    marbles.length = 0;
    ripples.length = 0;
    deployed = 0;
    elapsed = 0;
    tick = 0;
    accumulator = 0;
    ended = false;
    pointer = null;
    dragged = null;
    const layout = replayInput?.layout ?? currentChallenge.layout;
    layout.forEach((item) => addObstacle(item.stickerId, item.x * width, item.y * height, item.angle));
    initialLayout = captureLayout();
    onTime(60);
    onDeploy(0);
    onChallenge(currentChallenge);
  }

  function start() {
    if (started || ended) return;
    started = true;
    lastFrame = performance.now();
  }

  function spawn() {
    const spread = Math.min(width * 0.32, 150);
    marbles.push({
      x: width / 2 + (random() - 0.5) * spread * 2,
      y: 28,
      vx: (random() - 0.5) * 180,
      vy: 40,
      r: 10,
      hue: Math.floor(random() * 40) + 190
    });
  }

  function collide(marble, obstacle) {
    if (obstacle.kind === "plank") {
      const dx = marble.x - obstacle.x;
      const dy = marble.y - obstacle.y;
      const cos = Math.cos(-obstacle.angle);
      const sin = Math.sin(-obstacle.angle);
      const localX = dx * cos - dy * sin;
      const localY = dx * sin + dy * cos;
      const nearestX = clamp(localX, -obstacle.length / 2, obstacle.length / 2);
      const nearestY = clamp(localY, -obstacle.width / 2, obstacle.width / 2);
      const diffX = localX - nearestX;
      const diffY = localY - nearestY;
      const distance = Math.hypot(diffX, diffY);
      if (distance >= marble.r) return false;
      const localNormalX = distance ? diffX / distance : 0;
      const localNormalY = distance ? diffY / distance : -1;
      const normalX = localNormalX * cos + localNormalY * sin;
      const normalY = -localNormalX * sin + localNormalY * cos;
      const velocity = marble.vx * normalX + marble.vy * normalY;
      if (velocity > 0) return false;
      marble.x = obstacle.x + (nearestX + localNormalX * (marble.r + 0.5)) * cos + (nearestY + localNormalY * (marble.r + 0.5)) * sin;
      marble.y = obstacle.y - (nearestX + localNormalX * (marble.r + 0.5)) * sin + (nearestY + localNormalY * (marble.r + 0.5)) * cos;
      marble.vx -= 1.65 * velocity * normalX;
      marble.vy -= 1.65 * velocity * normalY;
    } else {
      const dx = marble.x - obstacle.x;
      const dy = marble.y - obstacle.y;
      const distance = Math.hypot(dx, dy);
      const minDistance = marble.r + obstacle.radius;
      if (distance >= minDistance) return false;
      const nx = dx / (distance || 1);
      const ny = dy / (distance || 1);
      const velocity = marble.vx * nx + marble.vy * ny;
      if (velocity > 0) return false;
      marble.x = obstacle.x + nx * minDistance;
      marble.y = obstacle.y + ny * minDistance;
      marble.vx -= 1.65 * velocity * nx;
      marble.vy -= 1.65 * velocity * ny;
    }
    ripples.push({ x: marble.x, y: marble.y, radius: 3, alpha: 0.75, color: obstacle.color });
    onBounce(obstacle);
    return true;
  }

  function applyReplayActions() {
    if (!playback) return;
    while (replayActionIndex < playback.actions.length && playback.actions[replayActionIndex].frame <= tick) {
      const action = playback.actions[replayActionIndex++];
      if (action.type === "place") addObstacle(action.stickerId, action.x * width, action.y * height, action.angle);
      else if (obstacles[action.obstacleIndex]) {
        obstacles[action.obstacleIndex].x = clamp(action.x * width, 20, width - 20);
        obstacles[action.obstacleIndex].y = clamp(action.y * height, 55, height - 75);
      }
    }
  }

  function simulate() {
    tick++;
    elapsed = tick * stepSize;
    if (tick % 63 === 0) spawn();
    applyReplayActions();
    obstacles.forEach((item) => { item.spring += stepSize; });
    marbles.forEach((marble) => {
      marble.vy += 580 * stepSize;
      marble.x += marble.vx * stepSize;
      marble.y += marble.vy * stepSize;
      if (marble.x < marble.r || marble.x > width - marble.r) {
        marble.x = clamp(marble.x, marble.r, width - marble.r);
        marble.vx *= -0.72;
      }
      obstacles.forEach((obstacle) => collide(marble, obstacle));
    });
    const bucketX = width / 2;
    const bucketTop = height - 55;
    for (let i = marbles.length - 1; i >= 0; i--) {
      const marble = marbles[i];
      if (marble.y + marble.r >= bucketTop) {
        if (Math.abs(marble.x - bucketX) < 78) {
          deployed++;
          onDeploy(deployed);
          ripples.push({ x: bucketX, y: bucketTop, radius: 5, alpha: 1, color: "#3fb950" });
          if (deployed >= 10) finish();
        }
        marbles.splice(i, 1);
      } else if (marble.y > height + 30) marbles.splice(i, 1);
    }
    if (tick % 60 === 0) onTime(Math.max(0, 60 - Math.floor(elapsed)));
    if (tick >= maxRunFrames) finish();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.strokeStyle = "rgba(139,148,158,.18)";
    ctx.lineWidth = 1;
    for (let x = 20; x < width; x += 24) for (let y = 12; y < height; y += 24) {
      ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    obstacles.forEach((item) => {
      const spring = item.spring < 0.45 ? 1 + 0.18 * Math.exp(-item.spring * 10) * Math.cos(item.spring * 28) : 1;
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(spring, spring);
      if (item.kind === "plank") {
        ctx.rotate(item.angle);
        ctx.shadowColor = item.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = item.color;
        ctx.strokeStyle = "#0d1117";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-item.length / 2, -item.width / 2, item.length, item.width, 7); ctx.fill(); ctx.stroke();
      } else {
        ctx.shadowColor = item.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = item.color;
        ctx.strokeStyle = "#0d1117";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, item.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#0d1117";
        ctx.font = "bold 14px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(item.icon, 0, 1);
      }
      ctx.restore();
    });

    marbles.forEach((marble) => {
      const gradient = ctx.createRadialGradient(marble.x - 3, marble.y - 4, 1, marble.x, marble.y, marble.r);
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.35, `hsl(${marble.hue} 95% 72%)`);
      gradient.addColorStop(1, `hsl(${marble.hue} 80% 48%)`);
      ctx.save();
      ctx.shadowColor = `hsl(${marble.hue} 95% 65%)`;
      ctx.shadowBlur = 17;
      ctx.fillStyle = gradient;
      ctx.beginPath(); ctx.arc(marble.x, marble.y, marble.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    for (let i = ripples.length - 1; i >= 0; i--) {
      const ripple = ripples[i];
      ctx.strokeStyle = `${ripple.color}${Math.round(ripple.alpha * 255).toString(16).padStart(2, "0")}`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2); ctx.stroke();
      ripple.radius += 2.5;
      ripple.alpha -= 0.035;
      if (ripple.alpha <= 0) ripples.splice(i, 1);
    }
    ctx.save();
    ctx.shadowColor = "#3fb950";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(63,185,80,.13)";
    ctx.strokeStyle = "#3fb950";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 78, height - 57, 156, 54, [14, 14, 0, 0]);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function createReplay() {
    if (replayOverflow) return null;
    return {
      version: 1,
      seed,
      challengeId: currentChallenge.id,
      viewport: { width, height },
      layout: initialLayout,
      actions: replayMode ? playback.actions : recordedActions
    };
  }

  function finish() {
    if (ended || !started) return;
    ended = true;
    onEnd(deployed, createReplay(), currentChallenge.name, replayOverflow);
  }

  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    if (started && !ended) {
      accumulator += dt;
      while (accumulator >= stepSize && !ended) {
        simulate();
        accumulator -= stepSize;
      }
    }
    draw();
    requestAnimationFrame(frame);
  }

  function reset() {
    started = false;
    prepareRun();
    start();
  }

  function setChallenge(challenge) {
    const shouldStart = started;
    currentChallenge = challenge;
    playback = null;
    replayMode = false;
    started = false;
    prepareRun();
    if (shouldStart) start();
  }

  function playReplay(replayInput, challenge = currentChallenge) {
    currentChallenge = { ...challenge, id: replayInput.challengeId, seed: replayInput.seed, layout: replayInput.layout };
    started = false;
    prepareRun({ replay: replayInput });
    start();
  }

  function setTool(id) {
    if (byId[id]) selected = id;
  }

  function placeAtClient(clientX, clientY, id) {
    if (replayMode) return;
    const position = worldPoint(clientX, clientY);
    place(position.x, position.y, id);
  }

  prepareRun(replay ? { replay } : {});
  if (replay) start();
  requestAnimationFrame(frame);
  return { setTool, placeAtClient, start, reset, setChallenge, playReplay };
}
