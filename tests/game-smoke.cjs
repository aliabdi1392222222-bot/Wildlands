const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "game.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
assert.equal(scripts.length, 1, "game.html must contain exactly one inline game script");
const gameSource = scripts[0][1];

const canvasMethods = new Set([
  "clearRect", "fillRect", "strokeRect", "beginPath", "closePath", "moveTo",
  "lineTo", "quadraticCurveTo", "bezierCurveTo", "arc", "ellipse", "fill",
  "stroke", "save", "restore", "translate", "scale", "rotate", "setLineDash",
  "fillText", "createRadialGradient", "createLinearGradient"
]);
const gradientMock = { addColorStop() {} };
const canvasContext = new Proxy({ globalAlpha: 1 }, {
  get(target, key) {
    if (key in target) return target[key];
    if (key === "createRadialGradient" || key === "createLinearGradient") return () => gradientMock;
    return canvasMethods.has(String(key)) ? () => {} : undefined;
  },
  set(target, key, value) {
    target[key] = value;
    return true;
  }
});

const elements = new Map();
function makeElement(id) {
  const classNames = new Set();
  const listeners = Object.create(null);
  const el = {
    id,
    textContent: "",
    disabled: false,
    style: {},
    children: [],
    listeners,
    classList: {
      toggle(name, force) {
        const enabled = force === undefined ? !classNames.has(name) : Boolean(force);
        if (enabled) classNames.add(name);
        else classNames.delete(name);
        return enabled;
      },
      add(name) { classNames.add(name); },
      remove(name) { classNames.delete(name); },
      contains(name) { return classNames.has(name); }
    },
    addEventListener(type, callback) {
      (listeners[type] ||= []).push(callback);
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 120, height: 120 };
    },
    setPointerCapture() {},
    getContext() { return canvasContext; }
  };
  if (id === "soulRow") {
    el.children = Array.from({ length: 6 }, (_, i) => makeElement("soul-" + i));
  }
  return el;
}
const documentMock = {
  hidden: false,
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, makeElement(id));
    return elements.get(id);
  },
  addEventListener() {}
};
const stored = new Map();
const localStorageMock = {
  getItem(key) { return stored.has(key) ? stored.get(key) : null; },
  setItem(key, value) { stored.set(key, String(value)); },
  removeItem(key) { stored.delete(key); }
};
const windowMock = {
  addEventListener() {},
  confirm() { return true; }
};

vm.runInNewContext(gameSource, {
  document: documentMock,
  window: windowMock,
  localStorage: localStorageMock,
  requestAnimationFrame() { return 1; }
}, { timeout: 2000, filename: "game-inline.js" });

const api = windowMock.__FLOWEY_TEST__;
assert.ok(api, "test hooks must be available");
const ticks = count => {
  for (let i = 0; i < count; i++) api.update();
};
const state = () => api.getState();

api.clearProgress();
api.start();
// Exercise the upgraded Canvas renderer, including every projectile skin.
state().bullets.push(...["cross", "star", "shard", "flame", "fire", "dentata", "glove", "dot"].map((kind, i) => ({
  x: 230 + i * 42, y: 390, vx: 1, vy: -1, color: "#ff9b43", r: 8, age: i * 8, kind
})));
state().beams.push({ x: 310, y: 410, orientation: "v", warning: 0, duration: 20 });
state().beams.push({ x: 0, y: 430, orientation: "h", warning: 10, duration: 20 });
state().bombs.push({ x: 500, y: 420, vy: 2, r: 9, mode: "fall", timer: 0 });
state().telegraphs.push({ type: "circle", x: 450, y: 420, r: 50, time: 20, done: false });
state().pickups.push({ x: 370, y: 430, heal: 4, color: "#6aff9d", life: 90, r: 9, kind: "flower" });
api.render();
state().bullets.length = 0;
state().beams.length = 0;
state().bombs.length = 0;
state().telegraphs.length = 0;
state().pickups.length = 0;
state().bossHp = 0;
api.beginReload();
assert.equal(state().mode, "retreat", "boss defeat must begin the retreat animation");
ticks(100);
assert.equal(state().mode, "storyReload", "retreat must lead to save-file reload");
ticks(95);
assert.equal(state().mode, "lockedDeath", "save reload must lock the heart");
assert.equal(state().playerLocked, true);
assert.equal(state().bossVisual.y, 0, "reloaded boss must return to its original vertical position");
assert.equal(state().bossVisual.scale, 1, "reloaded boss must return to its original size");
assert.equal(state().bossVisual.alpha, 1, "reloaded boss must be fully visible");

const before = { x: state().player.x, y: state().player.y };
api.moveJoystick({ clientX: 110, clientY: 60 });
assert.ok(Math.abs(api.getJoystick().x) > 0.5, "joystick input should be registered");
api.update();
assert.equal(state().player.x, before.x, "locked heart must not move horizontally");
assert.equal(state().player.y, before.y, "locked heart must not move vertically");
api.moveJoystick({ clientX: 60, clientY: 60 });
ticks(150);
assert.equal(state().mode, "storyReload", "first forced defeat must reload the save");

for (let death = 2; death <= 3; death++) {
  ticks(95);
  assert.equal(state().mode, "lockedDeath", "each reload must lead to a locked death");
  ticks(151);
  if (death < 3) {
    assert.equal(state().mode, "storyReload");
  } else {
    assert.equal(state().mode, "soulRescue", "three save-loop deaths must trigger the six souls");
api.render();
  }
}
assert.equal(state().story.preDeaths, 3);
ticks(165);
assert.equal(state().mode, "fightSelect", "the soul rescue must reveal the central FIGHT action");
assert.equal(elements.get("centerFight").classList.contains("hidden"), false);
api.render();

state().bossHp = 1;
api.fight();
assert.equal(state().mode, "lockedDeath", "final FIGHT victory must start the no-save death sequence");
assert.equal(state().story.kind, "post");
assert.equal(state().bossHp, 0, "the defeated boss must not regain saved HP");

for (let death = 1; death <= 3; death++) {
  ticks(151);
  if (death < 3) assert.equal(state().mode, "lockedDeath");
  else assert.equal(state().mode, "finalSouls", "three no-save deaths must trigger the final soul attack");
  if (death === 3) api.render();
  assert.equal(state().bossHp, 0, "post-fight deaths must never reload the boss HP");
}
ticks(165);
assert.equal(state().mode, "flowey", "final soul animation must leave ordinary Flowey");
assert.equal(state().playerLocked, false);
assert.equal(state().hp, state().maxHp);
api.render();
assert.equal(localStorageMock.getItem("omegaFloweyProgress_v3"), null,
  "the no-save sequence must not write a new save");

for (let i = 0; i < 7; i++) api.mercy();
ticks(25);
assert.ok(state().floweyVisual.y < 185, "Flowey must physically step back");
assert.ok(state().floweyVisual.scale < 1, "Flowey must visibly move farther away");
assert.ok(state().floweyVisual.smile < 0.5, "Flowey's smile must fade");
api.render();

console.log("PASS: inline JavaScript parsed and ran in the mocked browser.");
console.log("PASS: retreat, 3 save reload/death loops, soul rescue, central FIGHT,");
console.log("      3 no-save death loops, final soul exit, mobile lock, and Flowey mercy animation.");
console.log("PASS: detailed Canvas character, soul, heart, beam, pickup, and projectile rendering paths.");
