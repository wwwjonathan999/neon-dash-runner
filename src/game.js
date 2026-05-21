const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const levelNameEl = document.querySelector("#levelName");
const attemptsEl = document.querySelector("#attempts");
const scoreEl = document.querySelector("#score");
const progressEl = document.querySelector("#progress");
const bestEl = document.querySelector("#best");
const meterFill = document.querySelector("#meterFill");
const overlay = document.querySelector("#overlay");
const overlayText = document.querySelector("#overlayText");
const startButton = document.querySelector("#startButton");

const WORLD = {
  width: 1280,
  height: 720,
  ground: 580,
  startX: 180,
  gravity: 2450,
  jumpVelocity: -860,
  speed: 420,
  ringPoints: 100
};

const player = {
  x: WORLD.startX,
  y: WORLD.ground - 58,
  size: 58,
  vy: 0,
  rotation: 0,
  grounded: true,
  jumpsLeft: 2
};

const levels = [
  {
    name: "Level 1: Intro Run",
    shortName: "Level 1",
    intro: "Level 1 is single-jump only. Learn the rhythm, clear the gaps, then unlock Level 2.",
    complete: "Level 1 complete. Level 2 adds double jump and tighter timing.",
    levelEnd: 4300,
    speed: 380,
    maxJumps: 1,
    obstacles: [
      spike(820), block(1320, 56, 62), spike(1780), spike(2240),
      block(2700, 60, 78), spike(3220), block(3680, 56, 70)
    ],
    rings: makeRings([1120, 2040, 2960, 3840])
  },
  {
    name: "Level 2: Neon Lift",
    shortName: "Level 2",
    intro: "Level 2 enables double jump. Use the second jump to correct your arc and survive the denser patterns.",
    complete: "Level 2 complete. Level 3 raises the speed and stacks denser spike patterns.",
    levelEnd: 7350,
    speed: WORLD.speed,
    maxJumps: 2,
    obstacles: [
      spike(720), spike(930), block(1190, 56, 70), spike(1510),
      spike(1770), spike(1910), block(2280, 64, 96),
      spike(2660), spike(2810), spike(3020), block(3380, 68, 118),
      spike(3780), spike(3930), spike(4100), block(4460, 72, 142),
      spike(4860), block(5130, 62, 92), spike(5460), spike(5620),
      spike(5950), block(6260, 76, 152), spike(6640), spike(6800),
      spike(7040), spike(7240)
    ],
    rings: makeRings([1320, 2430, 3340, 4300, 5200, 6200])
  },
  {
    name: "Level 3: Spike Storm",
    shortName: "Level 3",
    intro: "Level 3 is the hard run. Triple jump is enabled, but the spikes come faster and the blocks leave less room.",
    complete: "All three levels complete. Jump back in for a cleaner run.",
    levelEnd: 9400,
    speed: 455,
    maxJumps: 3,
    obstacles: [
      spike(680), spike(850), block(1080, 58, 88), spike(1320),
      spike(1500), spike(1690), block(1940, 68, 128), spike(2260),
      spike(2410), block(2630, 72, 150), spike(2960), spike(3120),
      spike(3290), block(3560, 62, 108), spike(3860), spike(4010),
      block(4240, 76, 164), spike(4580), spike(4740), spike(4920),
      block(5200, 70, 136), spike(5520), spike(5680), spike(5880),
      block(6150, 82, 178), spike(6510), spike(6670), block(6910, 64, 118),
      spike(7240), spike(7390), spike(7560), block(7830, 78, 156),
      spike(8180), spike(8340), spike(8520), block(8790, 72, 144),
      spike(9100), spike(9280)
    ],
    rings: makeRings([1180, 2500, 3450, 4550, 5350, 6420, 7700, 8900])
  }
];

let state = "ready";
let currentLevelIndex = 0;
let currentLevel = levels[currentLevelIndex];
let distance = 0;
let attempts = 1;
let score = 0;
let best = loadBest();
let lastTime = 0;
let particles = [];
let cameraShake = 0;
let audioCtx = null;

function spike(x) {
  return {
    type: "spike",
    x,
    y: WORLD.ground,
    width: 72,
    height: 72
  };
}

function block(x, width, height) {
  return { type: "block", x, y: WORLD.ground - height, width, height };
}

function makeRings(xs) {
  return xs.map((x) => ({
    x,
    y: WORLD.ground - 150,
    radius: 18,
    collected: false
  }));
}

function loadBest() {
  return Number(localStorage.getItem(`neonDashBestLevel${currentLevelIndex + 1}`) || 0);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  ctx.setTransform(canvas.width / WORLD.width, 0, 0, canvas.height / WORLD.height, 0, 0);
}

function updateHud() {
  const progress = Math.min(100, Math.floor((distance / currentLevel.levelEnd) * 100));
  best = Math.max(best, progress);
  levelNameEl.textContent = currentLevel.name;
  attemptsEl.textContent = `Attempt ${attempts}`;
  scoreEl.textContent = `Score ${score}`;
  progressEl.textContent = `${progress}%`;
  bestEl.textContent = `Best ${best}%`;
  meterFill.style.width = `${progress}%`;
  localStorage.setItem(`neonDashBestLevel${currentLevelIndex + 1}`, String(best));
}

function beginRun() {
  state = "playing";
  overlay.classList.add("is-hidden");
  distance = 0;
  score = 0;
  player.y = WORLD.ground - player.size;
  player.vy = 0;
  player.rotation = 0;
  player.grounded = true;
  player.jumpsLeft = currentLevel.maxJumps;
  particles = [];
  cameraShake = 0;
  currentLevel.rings.forEach((ring) => {
    ring.collected = false;
  });
  blip(360, 0.05, "sawtooth", 0.025);
  updateHud();
}

function restartRun() {
  attempts += 1;
  beginRun();
}

function hasNextLevel() {
  return currentLevelIndex < levels.length - 1;
}

function advanceLevel() {
  currentLevelIndex += 1;
  currentLevel = levels[currentLevelIndex];
  attempts = 1;
  best = loadBest();
  overlayText.textContent = currentLevel.intro;
  startButton.textContent = "Start Run";
  beginRun();
}

function jump() {
  if (state === "ready") {
    beginRun();
    return;
  }

  if (state === "won" && hasNextLevel()) {
    advanceLevel();
    return;
  }

  if (state === "crashed" || state === "won") {
    restartRun();
    return;
  }

  if (player.jumpsLeft <= 0) return;

  const isAirJump = currentLevel.maxJumps > 1 && !player.grounded;
  player.vy = WORLD.jumpVelocity;
  player.grounded = false;
  player.jumpsLeft -= 1;
  burst(player.x, player.y + player.size, isAirJump ? "#ff2bd6" : "#fbff3d", isAirJump ? 18 : 10);
  blip(isAirJump ? 860 : 660, 0.07, "square", isAirJump ? 0.024 : 0.02);
}

function crash() {
  if (state !== "playing") return;
  state = "crashed";
  cameraShake = 16;
  overlayText.textContent = "Crash. Hit Space, click, or tap to retry.";
  startButton.textContent = "Retry";
  overlay.classList.remove("is-hidden");
  burst(player.x + player.size / 2, player.y + player.size / 2, "#ff2bd6", 32);
  blip(110, 0.16, "sawtooth", 0.04);
}

function win() {
  state = "won";
  best = 100;
  localStorage.setItem(`neonDashBestLevel${currentLevelIndex + 1}`, "100");
  overlayText.textContent = `${currentLevel.complete} Completed in ${attempts} ${attempts === 1 ? "attempt" : "attempts"} with ${score} points.`;
  startButton.textContent = hasNextLevel() ? `Start Level ${currentLevelIndex + 2}` : "Run Again";
  overlay.classList.remove("is-hidden");
  burst(player.x + player.size / 2, player.y, "#00e5ff", 48);
  blip(880, 0.18, "triangle", 0.035);
  updateHud();
}

function update(dt) {
  if (state === "playing") {
    distance += currentLevel.speed * dt;
    player.vy += WORLD.gravity * dt;
    player.y += player.vy * dt;
    player.rotation += (player.grounded ? 1.6 : 7.8) * dt;

    if (player.y >= WORLD.ground - player.size) {
      player.y = WORLD.ground - player.size;
      player.vy = 0;
      player.grounded = true;
      player.jumpsLeft = currentLevel.maxJumps;
      player.rotation = Math.round(player.rotation / (Math.PI / 2)) * (Math.PI / 2);
    }

    collectRings();

    if (hitsObstacle()) {
      crash();
    } else if (distance >= currentLevel.levelEnd) {
      win();
    }
  }

  particles = particles
    .map((particle) => ({
      ...particle,
      x: particle.x + particle.vx * dt,
      y: particle.y + particle.vy * dt,
      vy: particle.vy + 620 * dt,
      life: particle.life - dt
    }))
    .filter((particle) => particle.life > 0);

  cameraShake = Math.max(0, cameraShake - 44 * dt);
  updateHud();
}

function collectRings() {
  for (const ring of currentLevel.rings) {
    if (ring.collected) continue;
    const screenX = ring.x - distance + WORLD.startX;
    const dx = player.x + player.size / 2 - screenX;
    const dy = player.y + player.size / 2 - ring.y;
    if (Math.hypot(dx, dy) < ring.radius + player.size * 0.45) {
      ring.collected = true;
      score += WORLD.ringPoints;
      burst(screenX, ring.y, "#fbff3d", 16);
      blip(980, 0.08, "sine", 0.02);
    }
  }
}

function hitsObstacle() {
  const playerBox = {
    x: player.x + 9,
    y: player.y + 9,
    width: player.size - 18,
    height: player.size - 18
  };

  return currentLevel.obstacles.some((obstacle) => {
    const screenX = obstacle.x - distance + WORLD.startX;
    if (screenX > player.x + player.size + 24 || screenX + obstacle.width < player.x - 24) {
      return false;
    }

    if (obstacle.type === "block") {
      return rectsOverlap(playerBox, {
        x: screenX,
        y: obstacle.y,
        width: obstacle.width,
        height: obstacle.height
      });
    }

    return rectTriangleOverlap(playerBox, {
      left: screenX + 8,
      right: screenX + obstacle.width - 8,
      baseY: obstacle.y,
      tipX: screenX + obstacle.width / 2,
      tipY: obstacle.y - obstacle.height + 8
    });
  });
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function rectTriangleOverlap(rect, triangle) {
  const rectRight = rect.x + rect.width;
  const rectBottom = rect.y + rect.height;
  if (rectRight < triangle.left || rect.x > triangle.right || rectBottom < triangle.tipY || rect.y > triangle.baseY) {
    return false;
  }

  const corners = [
    { x: rect.x, y: rect.y },
    { x: rectRight, y: rect.y },
    { x: rect.x, y: rectBottom },
    { x: rectRight, y: rectBottom }
  ];
  const trianglePoints = [
    { x: triangle.tipX, y: triangle.tipY },
    { x: triangle.left, y: triangle.baseY },
    { x: triangle.right, y: triangle.baseY }
  ];

  return corners.some((point) => pointInTriangle(point, trianglePoints)) ||
    trianglePoints.some((point) => pointInRect(point, rect));
}

function pointInTriangle(point, triangle) {
  const [a, b, c] = triangle;
  const area = triangleArea(a, b, c);
  const area1 = triangleArea(point, b, c);
  const area2 = triangleArea(a, point, c);
  const area3 = triangleArea(a, b, point);
  return Math.abs(area - (area1 + area2 + area3)) < 0.5;
}

function triangleArea(a, b, c) {
  return Math.abs((a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) / 2);
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height;
}

function draw() {
  ctx.save();
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);

  if (cameraShake > 0) {
    ctx.translate((Math.random() - 0.5) * cameraShake, (Math.random() - 0.5) * cameraShake);
  }

  drawBackground();
  drawGround();
  drawRings();
  drawObstacles();
  drawPlayer();
  drawParticles();

  ctx.restore();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, "#08091d");
  gradient.addColorStop(0.58, "#111332");
  gradient.addColorStop(1, "#070816");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 1;
  const offset = -(distance * 0.18) % 64;
  for (let x = offset; x < WORLD.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD.height);
    ctx.stroke();
  }
  for (let y = 52; y < WORLD.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD.width, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.78;
  for (let i = 0; i < 42; i += 1) {
    const x = (i * 173 - distance * (0.12 + (i % 5) * 0.035)) % (WORLD.width + 80);
    const y = 70 + ((i * 89) % 330);
    ctx.fillStyle = i % 3 === 0 ? "#ff2bd6" : "#00e5ff";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.restore();
}

function drawGround() {
  ctx.save();
  ctx.fillStyle = "#080a18";
  ctx.fillRect(0, WORLD.ground, WORLD.width, WORLD.height - WORLD.ground);
  ctx.strokeStyle = "#fbff3d";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#fbff3d";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.ground);
  ctx.lineTo(WORLD.width, WORLD.ground);
  ctx.stroke();

  ctx.globalAlpha = 0.48;
  ctx.strokeStyle = "#ff2bd6";
  ctx.lineWidth = 1;
  const offset = -(distance * 0.8) % 42;
  for (let x = offset; x < WORLD.width; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.ground);
    ctx.lineTo(x - 64, WORLD.height);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.size / 2, player.y + player.size / 2);
  ctx.rotate(player.rotation);
  ctx.fillStyle = "#00e5ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 22;
  ctx.fillRect(-player.size / 2, -player.size / 2, player.size, player.size);
  ctx.strokeRect(-player.size / 2, -player.size / 2, player.size, player.size);

  ctx.fillStyle = "#050613";
  ctx.shadowBlur = 0;
  ctx.fillRect(-16, -12, 10, 10);
  ctx.fillRect(8, -12, 10, 10);
  ctx.fillStyle = "#fbff3d";
  ctx.fillRect(-18, 12, 36, 6);
  ctx.restore();
}

function drawObstacles() {
  for (const obstacle of currentLevel.obstacles) {
    const x = obstacle.x - distance + WORLD.startX;
    if (x < -140 || x > WORLD.width + 140) continue;

    ctx.save();
    ctx.shadowColor = obstacle.type === "spike" ? "#ff2bd6" : "#00e5ff";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;

    if (obstacle.type === "spike") {
      drawSpike(x, obstacle);
    } else {
      ctx.fillStyle = "#141946";
      ctx.strokeStyle = "#00e5ff";
      ctx.fillRect(x, obstacle.y, obstacle.width, obstacle.height);
      ctx.strokeRect(x, obstacle.y, obstacle.width, obstacle.height);
      ctx.fillStyle = "rgba(0, 229, 255, 0.16)";
      ctx.fillRect(x + 8, obstacle.y + 8, obstacle.width - 16, obstacle.height - 16);
    }

    ctx.restore();
  }
}

function drawSpike(x, obstacle) {
  ctx.fillStyle = "#ff2bd6";
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(x + obstacle.width / 2, obstacle.y - obstacle.height);
  ctx.lineTo(x + obstacle.width, obstacle.y);
  ctx.lineTo(x, obstacle.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.beginPath();
  ctx.moveTo(x + obstacle.width / 2, obstacle.y - obstacle.height + 14);
  ctx.lineTo(x + obstacle.width - 15, obstacle.y - 6);
  ctx.lineTo(x + 15, obstacle.y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawRings() {
  for (const ring of currentLevel.rings) {
    if (ring.collected) continue;
    const x = ring.x - distance + WORLD.startX;
    if (x < -80 || x > WORLD.width + 80) continue;
    ctx.save();
    ctx.strokeStyle = "#fbff3d";
    ctx.lineWidth = 5;
    ctx.shadowColor = "#fbff3d";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.radius + Math.sin(performance.now() / 110) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 360;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3 + Math.random() * 5,
      color,
      life: 0.35 + Math.random() * 0.42
    });
  }
}

function drawParticles() {
  ctx.save();
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life * 2);
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 14;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.restore();
}

function blip(frequency, duration, type, gain) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const volume = audioCtx.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = type;
    volume.gain.value = gain;
    oscillator.connect(volume);
    volume.connect(audioCtx.destination);
    oscillator.start();
    volume.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    oscillator.stop(audioCtx.currentTime + duration);
  } catch {
    audioCtx = null;
  }
}

function loop(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    jump();
  }
});
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
startButton.addEventListener("click", jump);

resizeCanvas();
overlayText.textContent = currentLevel.intro;
updateHud();
requestAnimationFrame(loop);
