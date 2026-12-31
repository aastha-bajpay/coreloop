import { badgeTitles, stickers } from "../data/stickers.js";

export function createHUD({ onReset, onTool, onMute, onPlace }) {
  const timer = document.querySelector("#timer");
  const count = document.querySelector("#deploy-count");
  const endCard = document.querySelector("#end-card");
  const badgeTitle = document.querySelector("#badge-title");
  const badgeScore = document.querySelector("#badge-score");
  const muteButton = document.querySelector("#mute-button");
  const copyButton = document.querySelector("#copy-button");
  const list = document.querySelector("#sticker-list");
  let muted = false;
  let finalScore = 0;
  let dragStart = null;

  stickers.forEach((sticker, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `sticker ${sticker.kind === "hazard" ? "hazard" : ""} ${index === 0 ? "selected" : ""}`;
    button.dataset.id = sticker.id;
    button.style.setProperty("--sticker-color", sticker.color);
    button.setAttribute("aria-pressed", String(index === 0));
    button.innerHTML = `<span class="sticker-icon" aria-hidden="true">${sticker.icon}</span><span>${sticker.name}</span>`;
    button.addEventListener("click", () => {
      list.querySelectorAll(".sticker").forEach((item) => {
        item.classList.remove("selected");
        item.setAttribute("aria-pressed", "false");
      });
      button.classList.add("selected");
      button.setAttribute("aria-pressed", "true");
      onTool(sticker.id);
    });
    list.append(button);
  });
  list.addEventListener("pointerdown", (event) => {
    const button = event.target.closest(".sticker");
    if (button) dragStart = { id: button.dataset.id, x: event.clientX, y: event.clientY };
  });
  window.addEventListener("pointerup", (event) => {
    if (dragStart && Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) > 12) {
      onPlace(event.clientX, event.clientY, dragStart.id);
    }
    dragStart = null;
  });

  document.querySelector("#reset-button").addEventListener("click", () => {
    endCard.hidden = true;
    onReset();
  });
  muteButton.addEventListener("click", () => {
    muted = !muted;
    muteButton.setAttribute("aria-pressed", String(muted));
    muteButton.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    muteButton.querySelector(".button-copy").textContent = muted ? "Sound off" : "Sound on";
    onMute(muted);
  });
  copyButton.addEventListener("click", async () => {
    const text = `I deployed ${finalScore} PR${finalScore === 1 ? "" : "s"} to 2027 in CI/CD Drop. ${badgeTitle.textContent} ✨`;
    try {
      await navigator.clipboard.writeText(text);
      copyButton.innerHTML = "Copied! <span aria-hidden=\"true\">✓</span>";
      setTimeout(() => { copyButton.innerHTML = "Copy score <span aria-hidden=\"true\">↗</span>"; }, 1600);
    } catch (error) {
      copyButton.textContent = "Clipboard unavailable";
      setTimeout(() => { copyButton.innerHTML = "Copy score <span aria-hidden=\"true\">↗</span>"; }, 1600);
    }
  });

  return {
    setTime(value) { timer.textContent = String(value).padStart(2, "0"); },
    setCount(value) { count.textContent = String(value); },
    showResult(score) {
      finalScore = score;
      badgeTitle.textContent = badgeTitles[Math.floor(Math.random() * badgeTitles.length)];
      badgeScore.textContent = `${score} / 10 PRs deployed to 2027`;
      const confetti = document.createElement("div");
      confetti.className = "confetti-layer";
      confetti.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 28; i++) {
        const piece = document.createElement("i");
        piece.style.setProperty("--x", `${Math.random() * 100}%`);
        piece.style.setProperty("--delay", `${Math.random() * 0.8}s`);
        piece.style.setProperty("--confetti-color", ["#3fb950", "#58a6ff", "#e3b341", "#a371f7", "#ff7b72"][i % 5]);
        confetti.append(piece);
      }
      document.querySelector(".canvas-frame .confetti-layer")?.remove();
      document.querySelector(".canvas-frame").append(confetti);
      endCard.hidden = false;
    },
    hideResult() {
      endCard.hidden = true;
      document.querySelector(".canvas-frame .confetti-layer")?.remove();
    }
  };
}
