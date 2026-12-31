import "./styles/theme.css";
import { createSynth } from "./audio/synth.js";
import { getChallenges } from "./data/challenges.js";
import { createGame } from "./game/physics.js";
import { decodeReplay } from "./game/replay.js";
import { createHUD } from "./ui/hud.js";

const synth = createSynth();
const challenges = getChallenges();
const params = new URLSearchParams(window.location.search);
let replay = null;
let replayError = "";

if (params.has("replay")) {
  try {
    replay = decodeReplay(params.get("replay"));
  } catch (error) {
    replayError = error.message;
  }
}

let game;
window.addEventListener("pointerdown", () => synth.unlock(), { once: true });

const hud = createHUD({
  challenges,
  onReset: () => { hud.hideResult(); game.reset(); },
  onTool: (id) => game.setTool(id),
  onMute: (muted) => synth.setMuted(muted),
  onPlace: (x, y, id) => game.placeAtClient(x, y, id),
  onStart: () => game.start(),
  onChallenge: (challenge) => game.setChallenge(challenge),
  onReplay: (data) => {
    hud.setTutorialVisible(false);
    game.playReplay(data, challenges.find((item) => item.id === data.challengeId) || challenges[0]);
  }
});

const initialChallenge = challenges.find((item) => item.id === replay?.challengeId) || challenges[0];
game = createGame(document.querySelector("#game-canvas"), {
  onBounce: (sticker) => synth.bounce(sticker),
  onDeploy: (count) => { hud.setCount(count); if (count > 0) synth.celebrate(); },
  onTime: (seconds) => hud.setTime(seconds),
  onEnd: (score, data, challengeName, overflow) => {
    hud.showResult(score, data, challengeName);
    if (overflow) hud.showStatus("This run has too many moves for a replay link, but its score is still shareable.");
  },
  onChallenge: (challenge) => hud.setChallenge(challenge),
  initialChallenge,
  replay
});

if (replay) {
  hud.setTutorialVisible(false);
  hud.showStatus(`Replaying a shared ${initialChallenge.name} run.`);
} else if (replayError) {
  hud.showStatus(`${replayError} Start a fresh run instead.`);
}
