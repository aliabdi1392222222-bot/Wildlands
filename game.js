(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const ui = {
    hpText: document.getElementById("hpText"),
    hpBar: document.getElementById("hpBar"),
    bossText: document.getElementById("bossText"),
    bossBar: document.getElementById("bossBar"),
    message: document.getElementById("message"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayText: document.getElementById("overlayText"),
    start: document.getElementById("startBtn"),
    pause: document.getElementById("pauseBtn"),
    restart: document.getElementById("restartBtn"),
    attack: document.getElementById("attackBtn"),
    heal: document.getElementById("healBtn"),
    healCount: document.getElementById("healCount")
  };

  const W = canvas.width;
  const H = canvas.height;
  const arena = { x: 110, y: 145, w: 680, h: 330 };
  const keys = Object.create(null);
  const touch = { up: false, down: false, left: false, right: false };
  const state = {
    running: false,
    paused: false,
    ended: false,
    tick: 0,
    hp: 100,
    maxHp: 100,
    bossHp: 100,
    heals: 3,
    phase: 1,
    phaseTimer: 0,
    attackFlash: 0,
    invulnerable: 0,
    spawnClock: 0,
    score: 0,
    bullets: [],
    particles: [],
    beams: [],
    warning: null,
    player: { x: 450, y: 400, r: 10, speed: 3.4 }
  };

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const random = (min, max) => min + Math.random() * (max - min);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function setMessage(text) {
    ui.message.textContent = text;
  }

  function updateHud() {
    ui.hpText.textContent = Math.ceil(state.hp) + " / " + state.maxHp;
    ui.hpBar.style.width = (state.hp / state.maxHp * 100) + "%";
    ui.bossText.textContent = Math.ceil(state.bossHp) + "%";
    ui.bossBar.style.width = state.bossHp + "%";
    ui.healCount.textContent = state.heals;
  }

  function resetGame() {
    state.running = false;
    state.paused = false;
    state.ended = false;
    state.tick = 0;
    state.hp = 100;
    state.bossHp = 100;
    state.heals = 3;
    state.phase = 1;
    state.phaseTimer = 0;
    state.attackFlash = 0;
    state.invulnerable = 0;
    state.spawnClock = 0;
    state.score = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    state.beams.length = 0;
    state.warning = null;
    state.player.x = 450;
    state.player.y = 400;
    ui.pause.textContent = "توقف";
    ui.overlay.classList.remove("hidden");
    ui.overlayTitle.textContent = "آماده‌ای؟";
    ui.overlayText.textContent = "از قلبت محافظت کن، گلوله‌ها را جاخالی بده و وقتی هسته باز شد حمله کن.";
    ui.start.textContent = "نبرد";
    setMessage("برای شروع، دکمه «نبرد» را بزن.");
    updateHud();
    draw();
  }

  function startGame() {
    if (state.ended) resetGame();
    state.running = true;
    state.paused = false;
    ui.overlay.classList.add("hidden");
    ui.pause.textContent = "توقف";
    setMessage("هسته را زیر نظر بگیر؛ زمان حمله مهم است!");
  }

  function togglePause() {
    if (state.ended || !state.running) return;
    state.paused = !state.paused;
    ui.pause.textContent = state.paused ? "ادامه" : "توقف";
    setMessage(state.paused ? "مبارزه متوقف شد." : "مبارزه ادامه دارد!");
    if (state.paused) draw();
  }

  function heal() {
    if (!state.running || state.paused || state.ended) return;
    if (state.heals <= 0 || state.hp >= state.maxHp) {
      setMessage(state.heals <= 0 ? "درمانی باقی نمانده!" : "سلامتی کامل است.");
      return;
    }
    state.heals--;
    state.hp = Math.min(state.maxHp, state.hp + 32);
    burst(state.player.x, state.player.y, "#6bffb2", 14);
    setMessage("قلبت کمی جان گرفت.");
    updateHud();
  }

  function addBullet(x, y, vx, vy, radius = 7, color = "#ffbd58", damage = 9) {
    state.bullets.push({ x, y, vx, vy, r: radius, color, damage, life: 260 });
  }

  function burst(x, y, color, amount = 8) {
    for (let i = 0; i < amount; i++) {
      const angle = random(0, Math.PI * 2);
      const speed = random(1, 4);
      state.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: random(16, 32), color, r: random(2, 4)
      });
    }
  }

  function spawnPattern() {
    const p = state.phase;
    const pattern = Math.floor(random(0, p === 1 ? 3 : 4));
    if (pattern === 0) {
      const count = 7 + p * 2;
      for (let i = 0; i < count; i++) {
        const x = arena.x + 25 + i * (arena.w - 50) / (count - 1);
        addBullet(x, arena.y - 12, random(-.35, .35), random(2.1, 3.1) + p * .35, 6, "#ffb84d", 8);
      }
    } else if (pattern === 1) {
      const side = Math.random() < .5 ? -1 : 1;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        addBullet(450, 270, Math.cos(angle) * (2.2 + p * .25), Math.sin(angle) * (2.2 + p * .25), 7, "#e879ff", 9);
      }
      state.warning = { text: side < 0 ? "موج انفجاری!" : "حلقه گلوله‌ها!", time: 35 };
    } else if (pattern === 2) {
      for (let i = 0; i < 5; i++) {
        const x = random(arena.x + 35, arena.x + arena.w - 35);
        state.beams.push({ x, y: arena.y, w: 18, h: arena.h, timer: 34, active: 38 });
      }
      state.warning = { text: "مواظب ستون‌های نور باش!", time: 34 };
    } else {
      for (let i = 0; i < 6; i++) {
        const x = random(arena.x + 20, arena.x + arena.w - 20);
        addBullet(x, arena.y + arena.h + 10, random(-1, 1), -random(2.5, 3.8), 8, "#ff657d", 10);
      }
    }
  }

  function damagePlayer(amount) {
    if (state.invulnerable > 0 || state.ended) return;
    state.hp = Math.max(0, state.hp - amount);
    state.invulnerable = 48;
    burst(state.player.x, state.player.y, "#ff5a75", 12);
    setMessage("ضربه خوردی! حرکتت را ادامه بده.");
    updateHud();
    if (state.hp <= 0) finish(false);
  }

  function attack() {
    if (!state.running || state.paused || state.ended) return;
    if (state.phaseTimer % 180 < 82) {
      setMessage("هسته هنوز بسته است؛ جاخالی بده!");
      return;
    }
    state.bossHp = Math.max(0, state.bossHp - 7);
    state.attackFlash = 12;
    state.score += 100;
    burst(450, 110, "#ffe66d", 18);
    setMessage("ضربه موفق! هسته آسیب دید.");
    updateHud();
    if (state.bossHp <= 0) finish(true);
  }

  function finish(win) {
    state.running = false;
    state.ended = true;
    state.paused = false;
    ui.overlay.classList.remove("hidden");
    ui.overlayTitle.textContent = win ? "پیروزی!" : "این بار نشد!";
    ui.overlayText.textContent = win
      ? "هسته شکست خورد. امتیاز تو: " + state.score
      : "قلبت خسته شد، اما می‌توانی دوباره تلاش کنی.";
    ui.start.textContent = "دوباره بازی کن";
    ui.pause.textContent = "توقف";
    setMessage(win ? "مبارزه با موفقیت تمام شد!" : "پایان مبارزه.");
    burst(450, 270, win ? "#ffe66d" : "#ff6680", 30);
    updateHud();
  }

  function movePlayer() {
    let dx = 0;
    let dy = 0;
    if (keys.ArrowLeft || keys.a || touch.left) dx--;
    if (keys.ArrowRight || keys.d || touch.right) dx++;
    if (keys.ArrowUp || keys.w || touch.up) dy--;
    if (keys.ArrowDown || keys.s || touch.down) dy++;
    if (dx && dy) { dx *= .7071; dy *= .7071; }
    state.player.x = clamp(state.player.x + dx * state.player.speed, arena.x + 15, arena.x + arena.w - 15);
    state.player.y = clamp(state.player.y + dy * state.player.speed, arena.y + 15, arena.y + arena.h - 15);
  }

  function update() {
    if (!state.running || state.paused || state.ended) return;
    state.tick++;
    state.phaseTimer++;
    state.spawnClock++;
    if (state.invulnerable > 0) state.invulnerable--;
    if (state.attackFlash > 0) state.attackFlash--;
    movePlayer();

    const nextPhase = state.bossHp < 55 ? 2 : 1;
    if (nextPhase !== state.phase) {
      state.phase = nextPhase;
      setMessage("مرحله دوم! الگوی حمله سریع‌تر شد.");
      burst(450, 115, "#ff5d8a", 24);
    }

    const interval = state.phase === 1 ? 76 : 54;
    if (state.spawnClock >= interval) {
      state.spawnClock = 0;
      spawnPattern();
    }

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx;
      b.y += b.vy;
      b.life--;
      if (distance(b, state.player) < b.r + state.player.r) {
        damagePlayer(b.damage);
        state.bullets.splice(i, 1);
        continue;
      }
      if (b.life <= 0 || b.x < arena.x - 40 || b.x > arena.x + arena.w + 40 || b.y < arena.y - 50 || b.y > arena.y + arena.h + 50) {
        state.bullets.splice(i, 1);
      }
    }

    for (let i = state.beams.length - 1; i >= 0; i--) {
      const beam = state.beams[i];
      beam.timer--;
      if (beam.timer <= 0 && beam.active > 0) {
        beam.active--;
        if (Math.abs(state.player.x - beam.x) < beam.w / 2 + state.player.r && state.player.y > arena.y && state.player.y < arena.y + arena.h) {
          damagePlayer(12);
        }
      }
      if (beam.timer <= 0 && beam.active <= 0) state.beams.splice(i, 1);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx; p.y += p.vy; p.life--;
      p.vx *= .97; p.vy *= .97;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.warning) {
      state.warning.time--;
      if (state.warning.time <= 0) state.warning = null;
    }
    if (state.tick % 12 === 0) updateHud();
  }

  function drawBackground() {
    ctx.fillStyle = "#080711";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = "#211a30";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 36) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
    const glow = ctx.createRadialGradient(450, 110, 10, 450, 110, 260);
    glow.addColorStop(0, "#9d315a55");
    glow.addColorStop(1, "#9d315a00");
    ctx.fillStyle = glow;
    ctx.fillRect(100, 0, 700, 330);
  }

  function drawBoss() {
    const bob = Math.sin(state.tick * .045) * 5;
    ctx.save();
    ctx.translate(450, 100 + bob);
    ctx.shadowBlur = 22;
    ctx.shadowColor = "#ff4b75";
    ctx.fillStyle = "#b92e57";
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e96b7e";
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + i * Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 58, Math.sin(a) * 30, 22, 12, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fff1bd";
    ctx.beginPath(); ctx.ellipse(-25, -5, 15, 20, -.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(25, -5, 15, 20, .2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#251026";
    ctx.beginPath(); ctx.arc(-23, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(23, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#42152c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 13, 23, .15, Math.PI - .15); ctx.stroke();
    if (state.attackFlash > 0) {
      ctx.strokeStyle = "#fff2a0"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawArena() {
    ctx.save();
    ctx.fillStyle = "#0d0c18";
    ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
    ctx.strokeStyle = "#f0e6ff";
    ctx.lineWidth = 4;
    ctx.strokeRect(arena.x, arena.y, arena.w, arena.h);
    ctx.restore();
  }

  function drawBullets() {
    for (const b of state.bullets) {
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const beam of state.beams) {
      if (beam.timer > 0) {
        ctx.fillStyle = "#ffef9b55";
        ctx.fillRect(beam.x - 14, arena.y, 28, arena.h);
      } else {
        ctx.fillStyle = "#ffed8c";
        ctx.shadowBlur = 18; ctx.shadowColor = "#fff3a0";
        ctx.fillRect(beam.x - beam.w / 2, arena.y, beam.w, arena.h);
        ctx.shadowBlur = 0;
      }
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (state.invulnerable > 0 && Math.floor(state.tick / 4) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#ff315f";
    ctx.fillStyle = "#ff315f";
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = "#fff";
    ctx.fillRect(-2, -7, 4, 14);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / 32);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawBackground();
    drawBoss();
    drawArena();
    drawBullets();
    drawPlayer();
    drawParticles();
    if (state.warning) {
      ctx.save();
      ctx.fillStyle = "#fff0a8";
      ctx.font = "bold 20px Tahoma";
      ctx.textAlign = "center";
      ctx.fillText(state.warning.text, 450, 130);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = "#c9bfd8";
    ctx.font = "13px Tahoma";
    ctx.textAlign = "center";
    ctx.fillText("هسته " + (state.phase === 1 ? "ناپایدار" : "خشمگین"), 450, 510);
    ctx.restore();
  }

  function frame() {
    update();
    draw();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
    keys[event.key] = true;
    if (event.key === " " && !event.repeat) attack();
    if (event.key.toLowerCase() === "h" && !event.repeat) heal();
    if (event.key.toLowerCase() === "p" && !event.repeat) togglePause();
  });
  window.addEventListener("keyup", event => { keys[event.key] = false; });
  window.addEventListener("blur", () => {
    for (const key in keys) keys[key] = false;
    for (const dir in touch) touch[dir] = false;
  });

  document.querySelectorAll("[data-dir]").forEach(button => {
    const dir = button.dataset.dir;
    const on = event => { event.preventDefault(); touch[dir] = true; };
    const off = event => { event.preventDefault(); touch[dir] = false; };
    button.addEventListener("pointerdown", on);
    button.addEventListener("pointerup", off);
    button.addEventListener("pointercancel", off);
    button.addEventListener("pointerleave", off);
  });

  ui.start.addEventListener("click", startGame);
  ui.pause.addEventListener("click", togglePause);
  ui.restart.addEventListener("click", resetGame);
  ui.attack.addEventListener("click", attack);
  ui.heal.addEventListener("click", heal);

  resetGame();
  requestAnimationFrame(frame);
})();
