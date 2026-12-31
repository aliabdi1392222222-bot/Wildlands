const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "game.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
assert.equal(scripts.length, 1, "game.html must contain one inline game script");
const source = scripts[0][1];
assert.match(html, /<div id="dialog" hidden aria-live="polite">[\s\S]*?<\/div>\s*<section class="screen">/,
  "status dialog must sit outside the battle screen so it cannot cover the Omega Flowey monitor");
assert.match(html, /#dialog\{position:relative;/,
  "status dialog must use normal document flow rather than overlaying the canvas");
assert.match(source, /Keep expression indicators outside the CRT glass/,
  "Flowey expression indicators must be drawn outside the monitor face");
assert.doesNotThrow(() => new Function(source), "inline JavaScript must parse");

const canvasMethods = new Set([
  "clearRect", "fillRect", "strokeRect", "beginPath", "closePath", "moveTo",
  "lineTo", "quadraticCurveTo", "bezierCurveTo", "arc", "ellipse", "fill",
  "stroke", "save", "restore", "translate", "scale", "rotate", "setLineDash",
  "fillText"
]);
const gradient = { addColorStop() {} };
const canvasContext = new Proxy({ globalAlpha: 1 }, {
  get(target, key) {
    if (key in target) return target[key];
    if (key === "createRadialGradient" || key === "createLinearGradient") return () => gradient;
    return canvasMethods.has(String(key)) ? () => {} : undefined;
  },
  set(target, key, value) { target[key] = value; return true; }
});

const elements = new Map();
function makeElement(id) {
  const classes = new Set();
  const listeners = Object.create(null);
  const el = {
    id, textContent: "", disabled: false, style: {}, children: [], listeners,
    classList: {
      toggle(name, force) {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name); else classes.delete(name);
        return on;
      },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); }
    },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 120, height: 120 }; },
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
const windowMock = { addEventListener() {}, confirm() { return true; } };

vm.runInNewContext(source, {
  document: documentMock,
  window: windowMock,
  localStorage: localStorageMock,
  requestAnimationFrame() { return 1; }
}, { timeout: 2000, filename: "game-inline.js" });

const api = windowMock.__FLOWEY_TEST__;
assert.ok(api, "test API must be available");
const state = () => api.getState();
const tick = count => { for (let i = 0; i < count; i++) api.update(); };
const testResults = [];

// 1) Opening scene and mobile touch lock behavior.
api.clearProgress();
api.start();
assert.equal(state().mode, "bossIntro");
assert.equal(elements.get("dialog").hidden, true, "dialogue must stay hidden over the Omega Flowey monitor");
api.render();
tick(50);
api.render();
tick(40);
api.render();
tick(65);
assert.equal(state().mode, "boss");
assert.equal(state().bossVisual.alpha, 1);
testResults.push("opening: six-SOUL reveal and Omega entrance");

// 2) Phase 1/4 group: all six attacks happen before the next SOUL.
api.setMode("boss");
state().phase = 1;
state().phaseAttackCount = 0;
for (let i = 0; i < 6; i++) {
  state().attackClock = 0;
  api.updateBoss();
}
assert.equal(state().mode, "soul");
assert.equal(state().phaseAttackCount, 6);
testResults.push("phase group 1/4: six attack patterns");

// 3) Phase 2/6 group: four distinct attack patterns.
api.setMode("boss");
state().phase = 2;
state().phaseAttackCount = 0;
for (let i = 0; i < 4; i++) {
  state().attackClock = 0;
  api.updateBoss();
}
assert.equal(state().mode, "soul");
assert.equal(state().phaseAttackCount, 4);
testResults.push("phase group 2/6: four attack patterns");

// 4) Phase 3/5: saved-position trap between attack pairs.
api.setMode("boss");
state().phase = 3;
state().phaseAttackCount = 0;
for (let i = 0; i < 2; i++) {
  state().attackClock = 0;
  api.updateBoss();
}
assert.equal(state().mode, "bossSave");
for (let i = 0; i < 82; i++) api.updateBossSaveTrap();
assert.equal(state().mode, "boss");
for (let i = 0; i < 2; i++) {
  state().attackClock = 0;
  api.updateBoss();
}
assert.equal(state().mode, "soul");
testResults.push("phase group 3/5: FILE 2? save trap and second attack pair");

// 5) Every SOUL uses its own attack family and visual rendering.
const soulExpectations = [
  { kind: "shard" },
  { kind: "glove" },
  { kind: "shoe" },
  { words: true },
  { kind: "fire" },
  { kind: "spark", telegraph: true }
];
for (let soul = 0; soul < 6; soul++) {
  state().savedSouls = soul;
  api.beginSoulStage();
  api.spawnSoulWave();
  api.render();
  const expected = soulExpectations[soul];
  if (expected.kind) {
    assert.ok(state().projectiles.some(b => b.kind === expected.kind),
      "SOUL " + soul + " should produce " + expected.kind);
  }
  if (expected.words) {
    assert.ok(state().wordGates.length >= 2, "purple SOUL should create book/word attacks");
  }
  if (expected.telegraph) {
    assert.ok(state().telegraphs.some(t => t.type === "crosshair"),
      "yellow SOUL should create a lock-on reticle");
  }
}
testResults.push("six SOUL minibosses: energy shards, gloves, stars/shoes, books, reflective discs, yellow lock-on");

// 6) SOUL attack damage cannot reduce player HP below 1.
api.setMode("soul");
state().hp = 5;
state().invuln = 0;
api.hurt(99);
assert.equal(state().hp, 1);
assert.equal(state().mode, "soul");
testResults.push("SOUL minigame damage is nonlethal");

// Missing ACT must repeat the current soul phase instead of saving it.
api.setMode("soul");
state().savedSouls = 0;
state().soulClock = 179;
state().soulWaveClock = 0;
state().actReady = false;
api.updateSoul();
assert.equal(state().actReady, true, "ACT prompt should appear at the soul checkpoint");
state().soulPromptClock = 259;
api.updateSoul();
assert.equal(state().mode, "boss", "missed ACT should return to the boss phase");
assert.equal(state().savedSouls, 0, "missed ACT must not save the soul");
testResults.push("missed ACT repeats the same soul checkpoint");

// 7) ACT rescues the current SOUL, stores progress, and converts attacks to healing items.
api.clearProgress();
for (let soul = 0; soul < 6; soul++) {
  state().savedSouls = soul;
  api.beginSoulStage();
  state().actReady = true;
  api.act();
  assert.equal(state().mode, "reward");
  assert.equal(state().savedSouls, soul + 1);
  assert.ok(state().pickups.length >= 6, "ACT should produce healing pickups");
  if (soul < 5) {
    api.useSaveProgressForNext();
    assert.equal(state().mode, "boss");
  }
}
api.useSaveProgressForNext();
assert.equal(state().mode, "finalIntro");
assert.equal(state().savedSouls, 6);
assert.equal(localStorageMock.getItem("omegaFloweyProgress_v3"), "6");
testResults.push("six ACT rescues, healing pickups, and persistent progress");

// Full end-to-end route: each boss phase leads to its correct SOUL in order.
api.clearProgress();
api.start();
tick(155);
assert.equal(state().mode, "boss");
for (let soul = 0; soul < 6; soul++) {
  const phase = soul + 1;
  state().phase = phase;
  state().phaseAttackCount = 0;
  const group = [1, 4].includes(phase) ? 1 : [2, 6].includes(phase) ? 2 : 3;
  const firstPair = group === 1 ? 6 : group === 2 ? 4 : 2;
  for (let i = 0; i < firstPair; i++) {
    state().attackClock = 0;
    api.updateBoss();
  }
  if (group === 3) {
    assert.equal(state().mode, "bossSave", "phase 3/5 must include FILE 2?");
    for (let i = 0; i < 82; i++) api.updateBossSaveTrap();
    for (let i = 0; i < 2; i++) {
      state().attackClock = 0;
      api.updateBoss();
    }
  }
  assert.equal(state().mode, "soul", "phase " + phase + " should lead to SOUL " + (soul + 1));
  assert.equal(state().savedSouls, soul, "SOUL order must remain sequential");
  state().soulClock = 179;
  state().soulWaveClock = 0;
  api.updateSoul();
  assert.equal(state().actReady, true);
  api.act();
  assert.equal(state().mode, "reward");
  state().pickups.length = 0;
  api.updateReward();
  if (soul < 5) assert.equal(state().mode, "boss");
}
assert.equal(state().savedSouls, 6);
assert.equal(state().mode, "finalIntro");
tick(166);
assert.equal(state().mode, "final");
assert.equal(state().bossVisual.alpha, 1, "Omega must remain visible when resuming at final phase");
testResults.push("full six-phase route reaches FINAL in the correct order");

// 8) Final phase lasts 60 seconds, then switches to stronger attacks.
api.setMode("final");
assert.equal(elements.get("centerFight").classList.contains("hidden"), false, "FINAL must show central FIGHT");
assert.equal(elements.get("centerFight").disabled, false);
assert.equal(elements.get("fight").style.display, "none", "bottom FIGHT should hide during FINAL");
elements.get("centerFight").listeners.click[0]();
assert.equal(state().mode, "timing", "central FIGHT should open timing");
assert.equal(elements.get("centerFight").textContent, "بزن!");
state().timing.position = 50;
elements.get("centerFight").listeners.click[0]();
assert.equal(state().mode, "final", "central timing tap should perform the hit");
state().bossHp = state().bossMax;
state().finalClock = 0;
state().finalAttackClock = 0;
state().finalHealClock = 0;
state().invuln = 1000000;
tick(3599);
assert.equal(state().mode, "final");
assert.equal(state().finalClock, 3599);
tick(1);
assert.equal(state().finalClock, 3600);
assert.equal(state().phase, 6);
testResults.push("final phase: 60-second weakened attack window");

// Resuming a save with six souls must show Omega during FINAL, not leave him off-screen.
localStorageMock.setItem("omegaFloweyProgress_v3", "6");
api.reset();
api.start();
assert.equal(state().mode, "finalIntro");
assert.equal(state().bossVisual.alpha, 1);
tick(166);
assert.equal(state().mode, "final");
assert.equal(state().bossVisual.alpha, 1);
assert.equal(elements.get("centerFight").classList.contains("hidden"), false);
testResults.push("saved six-soul resume opens directly into visible FINAL");

// 9) Defeat -> retreat -> 32 FILE 3 reload cycles -> FILE 6 ring.
api.clearProgress();
api.setMode("final");
state().bossHp = 1;
api.fight();
assert.equal(state().mode, "timing");
state().timing.position = 50;
api.fight();
assert.equal(state().mode, "retreat");
tick(88);
assert.equal(state().mode, "reload");
assert.equal(state().hp, state().maxHp);
tick(32 * 8);
assert.equal(state().reload.cycles, 32);
assert.equal(state().mode, "call");
assert.equal(state().reload.file, 6);
testResults.push("boss defeat: retreat, 32 FILE 3 cycles, FILE 6 ring");

// 10) ACT appears during FILE 6 before the ring catches the heart; help is not instant.
tick(44);
assert.equal(state().mode, "call");
assert.equal(state().actReady, true);
api.act();
assert.equal(state().reload.called, true);
assert.equal(state().mode, "call");
assert.equal(state().actReady, false);
state().reload.ring[0].x = state().player.x;
state().reload.ring[0].y = state().player.y;
api.updateCall();
assert.equal(state().mode, "saveFail");
testResults.push("FILE 6: ACT call, ring still closes, collision triggers failed alternate save");

// 11) Six SOULs rebel and Flowey remains.
for (let i = 0; i < 88; i++) api.updateSaveFail();
assert.equal(state().mode, "rebellion");
api.render();
for (let i = 0; i < 210; i++) api.updateRebellion();
assert.equal(state().mode, "flowey");
assert.equal(state().bossHp, 0);
assert.equal(state().hp, state().maxHp);
assert.equal(elements.get("dialog").hidden, false, "dialogue should reappear when ordinary Flowey returns");
assert.equal(elements.get("centerFight").classList.contains("hidden"), true, "central FIGHT should hide after normal Flowey returns");
assert.equal(elements.get("fight").style.display, "inline-block", "normal Flowey should use the regular action row");
api.render();
testResults.push("failed save -> six-SOUL rebellion -> ordinary Flowey");

// 12) Mercy changes Flowey's face/position and resolves after repeated choices.
for (let i = 0; i < 7; i++) api.mercy();
tick(28);
assert.ok(state().floweyVisual.y < 185);
assert.ok(state().floweyVisual.scale < 1);
assert.ok(state().floweyVisual.smile < 0.5);
for (let i = 0; i < 6; i++) api.mercy();
assert.equal(state().mode, "result");
testResults.push("Flowey mercy sequence: retreat, faded smile, escape");

// 13) Rendering paths for all new attack skins and scenes.
api.reset();
api.start();
state().projectiles.push(...["cross", "star", "shard", "shoe", "flame", "fire", "dentata", "glove", "dot"].map((kind, i) => ({
  x: 210 + i * 48, y: 390, vx: 1, vy: -1, color: "#ff9b43", r: 8, age: i * 8, kind
})));
state().beams.push(
  { x: 310, y: 410, orientation: "v", warning: 0, duration: 20 },
  { x: 0, y: 430, orientation: "h", warning: 10, duration: 20 }
);
state().seedPods.push({ x: 500, y: 420, vy: 2, r: 9, mode: "fall", timer: 0 });
state().telegraphs.push({ type: "circle", x: 450, y: 420, r: 50, time: 20, done: false });
state().pickups.push({ x: 370, y: 430, heal: 4, color: "#6aff9d", life: 90, r: 9, kind: "flower" });
api.render();
testResults.push("Canvas rendering: all projectile styles, beams, seed pods, telegraphs, and pickups");

console.log("PASS: inline JavaScript parses and runs in a mocked browser.");
for (const result of testResults) console.log("PASS: " + result);
