import { badgeTitles, stickers } from "../data/stickers.js";
import { replayUrl } from "../game/replay.js";

const BEST_KEY = "ci-cd-drop-best";

function readBest() {
  try {
    const value = Number.parseInt(localStorage.getItem(BEST_KEY) || "0", 10);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  } catch (error) {
    console.warn("Could not read the saved personal best.", error);
    return 0;
  }
}

export function createHUD({ challenges, onReset, onTool, onMute, onPlace, onStart, onChallenge, onReplay }) {
  const timer = document.querySelector("#timer");
  const count = document.querySelector("#deploy-count");
  const bestCount = document.querySelector("#best-count");
  const endCard = document.querySelector("#end-card");
  const tutorial = document.querySelector("#tutorial");
  const badgeTitle = document.querySelector("#badge-title");
  const badgeScore = document.querySelector("#badge-score");
  const badgeChallenge = document.querySelector("#badge-challenge");
  const badgeBest = document.querySelector("#badge-best");
  const muteButton = document.querySelector("#mute-button");
  const copyButton = document.querySelector("#copy-button");
  const copyReplayButton = document.querySelector("#copy-replay-button");
  const replayButton = document.querySelector("#replay-button");
  const challengeSelect = document.querySelector("#challenge-select");
  const list = document.querySelector("#sticker-list");
  const appStatus = document.querySelector("#app-status");
  let muted = false;
  let best = readBest();
  let bestAtRunStart = best;
  let finalScore = 0;
  let currentReplay = null;
  let dragStart = null;

  bestCount.textContent = String(best);
  challenges.forEach((challenge) => {
    const option = document.createElement("option");
    option.value = challenge.id;
    option.textContent = challenge.name;
    challengeSelect.append(option);
  });

  function setSelected(button, sticker, notify = true) {
    list.querySelectorAll(".sticker").forEach((item) => {
      item.classList.remove("selected");
      item.setAttribute("aria-pressed", "false");
    });
    button.classList.add("selected");
    button.setAttribute("aria-pressed", "true");
    document.querySelector("#sticker-detail-icon").textContent = sticker.icon;
    document.querySelector("#sticker-detail-icon").style.setProperty("--sticker-color", sticker.color);
    document.querySelector("#sticker-detail-title").textContent = sticker.name;
    document.querySelector("#sticker-detail-copy").textContent = sticker.description;
    if (notify) onTool(sticker.id);
  }

  stickers.forEach((sticker, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `sticker ${sticker.kind === "hazard" ? "hazard" : ""} ${index === 0 ? "selected" : ""}`;
    button.dataset.id = sticker.id;
    button.style.setProperty("--sticker-color", sticker.color);
    button.setAttribute("aria-pressed", String(index === 0));
    button.innerHTML = `<span class="sticker-icon" aria-hidden="true">${sticker.icon}</span><span>${sticker.name}</span>`;
    button.addEventListener("click", () => setSelected(button, sticker));
    list.append(button);
  });
  setSelected(list.querySelector(".sticker"), stickers[0], false);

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
  challengeSelect.addEventListener("change", () => {
    const challenge = challenges.find((item) => item.id === challengeSelect.value);
    if (challenge) {
      endCard.hidden = true;
      document.querySelector(".canvas-frame .confetti-layer")?.remove();
      onChallenge(challenge);
      showStatus("Challenge changed. The timer and board have been reset.");
    }
  });
  document.querySelector("#start-button").addEventListener("click", () => {
    tutorial.hidden = true;
    onStart();
  });
  document.querySelector("#reset-button").addEventListener("click", () => {
    endCard.hidden = true;
    tutorial.hidden = true;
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
    await copyText(text, copyButton, "Copy score");
  });
  copyReplayButton.addEventListener("click", async () => {
    if (!currentReplay) return;
    if (!navigator.clipboard?.writeText) {
      showStatus("Clipboard access is unavailable. The replay link was not copied.");
      return;
    }
    try {
      await navigator.clipboard.writeText(replayUrl(currentReplay));
      showStatus("Replay link copied. Send it to a teammate to replay this run.");
    } catch (error) {
      showStatus(`The replay link could not be copied: ${error.message}`);
    }
  });
  replayButton.addEventListener("click", () => {
    if (!currentReplay) return;
    endCard.hidden = true;
    onReplay(currentReplay);
  });

  async function copyText(text, button, label) {
    if (!navigator.clipboard?.writeText) {
      showStatus("Clipboard access is unavailable. The score was not copied.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied!";
      setTimeout(() => { button.textContent = label; }, 1600);
    } catch {
      showStatus("Clipboard access is unavailable. You can still share the replay link from the address bar.");
    }
  }

  function showStatus(message) {
    appStatus.textContent = message;
    appStatus.classList.add("visible");
    clearTimeout(showStatus.timeout);
    showStatus.timeout = setTimeout(() => appStatus.classList.remove("visible"), 5000);
  }

  return {
    setTime(value) { timer.textContent = String(value).padStart(2, "0"); },
    setCount(value) {
      count.textContent = String(value);
      if (value === 0) bestAtRunStart = best;
      if (value > best) {
        best = value;
        bestCount.textContent = String(best);
        try {
          localStorage.setItem(BEST_KEY, String(best));
        } catch (error) {
          showStatus("Your new personal best is shown for this visit but could not be saved on this device.");
          console.warn("Could not save the personal best.", error);
        }
      }
    },
    setChallenge(challenge) {
      challengeSelect.value = challenge.id;
      document.querySelector("#challenge-description").textContent = challenge.description;
    },
    setTutorialVisible(visible) { tutorial.hidden = !visible; },
    showResult(score, replay, challengeName) {
      finalScore = score;
      currentReplay = replay;
      badgeTitle.textContent = badgeTitles[score % badgeTitles.length];
      badgeChallenge.textContent = challengeName;
      badgeScore.textContent = `${score} / 10 PRs deployed to 2027`;
      badgeBest.textContent = score > bestAtRunStart ? "New personal best!" : `Personal best: ${best}`;
      replayButton.hidden = !replay;
      copyReplayButton.hidden = !replay;
      endCard.hidden = false;
    },
    hideResult() {
      endCard.hidden = true;
      document.querySelector(".canvas-frame .confetti-layer")?.remove();
    },
    showStatus
  };
}
