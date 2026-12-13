import "./style.css";
import { GameApp } from "./app/GameApp";
import type { GameDebugSnapshot } from "./scenes/GameplayScene";

declare global {
  interface Window {
    __blockRescueDebug?: { getSnapshot: () => GameDebugSnapshot | null };
  }
}

const root = document.querySelector<HTMLElement>("#app");
if (!root) {
  throw new Error("Block Rescue root element was not found");
}

const gameApp = new GameApp();
void gameApp
  .init(root)
  .then(() => {
    if (import.meta.env.DEV) {
      window.__blockRescueDebug = { getSnapshot: () => gameApp.getDebugSnapshot() };
    }
  })
  .catch(() => {
    gameApp.destroy();
    root.innerHTML = "<section class='startup-error' role='alert'><h1>BLOCK RESCUE</h1><p>This browser could not start the WebGL game. Try a browser with WebGL enabled.</p></section>";
  });
