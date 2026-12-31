import "./styles/theme.css";
import { createSynth } from "./audio/synth.js";
import { createGame } from "./game/physics.js";
import { createHUD } from "./ui/hud.js";

const synth = createSynth();
let game;

window.addEventListener("pointerdown", () => synth.unlock(), { once: true });

const hud = createHUD({
  onReset: () => { hud.hideResult(); game.reset(); },
  onTool: (id) => game.setTool(id),
  onMute: (muted) => synth.setMuted(muted),
  onPlace: (x, y, id) => game.placeAtClient(x, y, id)
});

game = createGame(document.querySelector("#game-canvas"), {
  onBounce: (sticker) => synth.bounce(sticker),
  onDeploy: (count) => { hud.setCount(count); synth.celebrate(); },
  onTime: (seconds) => hud.setTime(seconds),
  onEnd: (score) => hud.showResult(score)
});
