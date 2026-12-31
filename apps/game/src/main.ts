import { createGameApp } from "./app/create-game-app.js";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("missing #app root");
createGameApp(root);
