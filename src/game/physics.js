import { stickers } from "../data/stickers.js";

const byId = Object.fromEntries(stickers.map((sticker) => [sticker.id, sticker]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createGame(canvas, { onBounce, onDeploy, onTime, onEnd }) {
  const ctx = canvas.getContext("2d");
  const marbles = [];
  const obstacles = [];
  const ripples = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let selected = "lint";
  let deployed = 0;
  let elapsed = 0;
  let spawnElapsed = 0;
  let ended = false;
  let lastFrame = performance.now();
  let pointer = null;
  let dragged = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function place(x, y, id = selected) {
    const sticker = byId[id];
    if (!sticker || y < 55 || y > height - 75 || x < 20 || x > width - 20) return;
    if (sticker.kind === "plank") {
      obstacles.push({ ...sticker, x, y, angle: -0.32 + Math.random() * 0.64, length: 94, width: 13 });
    } else {
      obstacles.push({ ...sticker, x, y, radius: 15 });
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (ended) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = point(event);
    dragged = obstacles.find((item) => Math.hypot(item.x - pointer.x, item.y - pointer.y) < (item.radius || item.length / 2));
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!pointer || ended) return;
    const next = point(event);
    if (dragged) {
      dragged.x = clamp(next.x, 20, width - 20);
      dragged.y = clamp(next.y, 55, height - 75);
    } else if (Math.hypot(next.x - pointer.x, next.y - pointer.y) < 12) {
      place(next.x, next.y);
    } else {
      place(next.x, next.y);
    }
    pointer = null;
    dragged = null;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointer && dragged) {
      const next = point(event);
      dragged.x = clamp(next.x, 20, width - 20);
      dragged.y = clamp(next.y, 55, height - 75);
    }
  });
  window.addEventListener("resize", resize);
  resize();

  function spawn() {
    const spread = Math.min(width * 0.32, 150);
    marbles.push({ x: width / 2 + (Math.random() - 0.5) * spread * 2, y: 28, vx: (Math.random() - 0.5) * 180, vy: 40, r: 10, hue: Math.floor(Math.random() * 40) + 190 });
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
      ctx.save();
      ctx.translate(item.x, item.y);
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
  }

  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.033);
    lastFrame = now;
    if (!ended) {
      elapsed += dt;
      spawnElapsed += dt;
      while (spawnElapsed >= 1.05) { spawn(); spawnElapsed -= 1.05; }
      if (Math.floor(elapsed) !== Math.floor(elapsed - dt)) onTime(Math.max(0, 60 - Math.floor(elapsed)));
      if (elapsed >= 60) finish();

      marbles.forEach((marble) => {
        marble.vy += 580 * dt;
        marble.x += marble.vx * dt;
        marble.y += marble.vy * dt;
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
    }

    ctx.clearRect(0, 0, width, height);
    draw();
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
    requestAnimationFrame(frame);
  }

  function finish() {
    if (ended) return;
    ended = true;
    onEnd(deployed);
  }

  function reset() {
    ended = false;
    elapsed = 0;
    deployed = 0;
    spawnElapsed = 0;
    marbles.length = 0;
    obstacles.length = 0;
    ripples.length = 0;
    onTime(60);
    onDeploy(0);
  }

  requestAnimationFrame(frame);
  return {
    setTool(id) { if (byId[id]) selected = id; },
    placeAtClient(clientX, clientY, id) {
      const rect = canvas.getBoundingClientRect();
      place(clientX - rect.left, clientY - rect.top, id);
    },
    reset
  };
}
