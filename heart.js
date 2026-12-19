const canvas = document.getElementById("heartCanvas");
const ctx = canvas.getContext("2d");
const replayBtn = document.getElementById("replayBtn");
const hudStatus = document.getElementById("hudStatus");
const statusText = document.getElementById("statusText");
const heartCaption = document.getElementById("heartCaption");
const entryVeil = document.getElementById("entryVeil");

/* Clear entry veil smoothly */
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    entryVeil.classList.add("is-cleared");
  });
});

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let isInitialized = false;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (isInitialized) {
    initStars();
    initAmbientRain();
  }
}
window.addEventListener("resize", resize);
resize();

/* Pre-rendered soft baby-pink radial glow sprite for ultra-smooth 60 FPS bloom */
function createGlowSprite(size, innerColor, midColor, outerColor) {
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const octx = off.getContext("2d");
  const r = size / 2;
  const g = octx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(0.62, outerColor);
  g.addColorStop(1, "rgba(255, 110, 180, 0)");
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const glowBright = createGlowSprite(
  96,
  "rgba(255, 240, 248, 0.95)",
  "rgba(255, 162, 208, 0.58)",
  "rgba(255, 92, 168, 0.16)"
);
const glowSoft = createGlowSprite(
  96,
  "rgba(255, 182, 220, 0.55)",
  "rgba(255, 122, 188, 0.28)",
  "rgba(255, 76, 158, 0.08)"
);
const coreAura = createGlowSprite(
  512,
  "rgba(255, 156, 208, 0.22)",
  "rgba(255, 92, 168, 0.09)",
  "rgba(180, 30, 100, 0.025)"
);

/* Taubin's classic plump 3D heart implicit surface: F(x, y, z) = 0
 * y = up, x = left/right, z = front/back depth */
function heartImplicit(x, y, z) {
  const a = x * x + 2.25 * z * z + y * y - 1;
  return a * a * a - x * x * y * y * y - (9 / 80) * z * z * y * y * y;
}

/* Numerical gradient for outward surface normal */
function heartNormal(x, y, z) {
  const eps = 0.002;
  const nx = heartImplicit(x + eps, y, z) - heartImplicit(x - eps, y, z);
  const ny = heartImplicit(x, y + eps, z) - heartImplicit(x, y - eps, z);
  const nz = heartImplicit(x, y, z + eps) - heartImplicit(x, y, z - eps);
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

/* Generate evenly distributed 3D points on the exact surface of the heart
 * using Fibonacci sphere directions + binary search root finding */
function buildHeartSurfacePoints(count) {
  const pts = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const originY = 0.12; // strictly inside the heart

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    // Slight cosine jitter for organic crystalline sparkle
    const dy = 1 - 2 * t;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - dy * dy));
    const theta = goldenAngle * i;

    const dx = Math.cos(theta) * radiusAtY;
    const dz = Math.sin(theta) * radiusAtY;

    // Binary search from inside (F < 0) to outside (F > 0)
    let lo = 0.05;
    let hi = 1.65;
    for (let step = 0; step < 18; step++) {
      const mid = (lo + hi) * 0.5;
      const val = heartImplicit(dx * mid, originY + dy * mid, dz * mid);
      if (val < 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const r = (lo + hi) * 0.5;
    const x = dx * r;
    const y = originY + dy * r;
    const z = dz * r;
    const n = heartNormal(x, y, z);

    pts.push({
      x,
      y: y - 0.12, // recenter nicely around origin
      z,
      nx: n.x,
      ny: n.y,
      nz: n.z,
    });
  }

  return pts;
}

/* Multilingual "love you" phrases (no random single letters!) */
const LOVE_PHRASES = [
  "Love you",          // English
  "Te amo",            // Spanish
  "Je t'aime",         // French
  "Ti amo",            // Italian
  "तुमसे प्यार है",    // Hindi
  "Ich liebe dich",    // German
  "Amo-te",            // Portuguese
  "愛してる",           // Japanese
  "사랑해",             // Korean
  "我爱你",             // Chinese
  "أحبك",              // Arabic
  "Люблю тебя",        // Russian
  "Seni seviyorum",    // Turkish
  "Σ' αγαπώ",          // Greek
  "Kocham cię",        // Polish
  "รักเธอ",             // Thai
  "Ik hou van je",     // Dutch
  "Jag älskar dig",    // Swedish
  "Mahal kita",        // Filipino
  "Nakupenda",         // Swahili
  "Anh yêu em",        // Vietnamese
  "Aku cinta kamu",    // Indonesian
  "Te quiero",         // Spanish (affectionate)
  "प्यार है तुमसे",    // Hindi (alt)
];

const HEART_FONT_STACK = `"Quicksand", "Segoe UI", "Nirmala UI", "Malgun Gothic", "Yu Gothic", "Microsoft YaHei", sans-serif`;

/* Create falling-to-heart phrase particles (tuned for crisp readability in 3D) */
const HEART_POINT_COUNT = width < 640 ? 155 : 255;
const INNER_SPARK_COUNT = width < 640 ? 55 : 90;

let heartParticles = [];
let ambientRain = [];
let burstSparks = [];
let starField = [];

let rotY = -0.35; // starting angle showing clear 3D volume
let rotX = 0.13;  // gentle tilt to admire the plush upper lobes
let targetRotX = 0.13;
let autoSpinSpeed = 0.34; // slow graceful rotation (radians/sec)
let velY = 0;
let isDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
let elapsedTime = 0;
let startTime = performance.now();
let collectedCount = 0;
let captionShown = false;

function initStars() {
  starField = [];
  const count = width < 640 ? 55 : 100;
  for (let i = 0; i < count; i++) {
    starField.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.4,
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.6,
    });
  }
}

function initAmbientRain() {
  ambientRain = [];
  const count = width < 640 ? 14 : 24;
  for (let i = 0; i < count; i++) {
    ambientRain.push({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 22 + Math.random() * 34,
      drift: (Math.random() - 0.5) * 14,
      size: 10 + Math.random() * 4.5,
      alpha: 0.08 + Math.random() * 0.16,
      char: LOVE_PHRASES[Math.floor(Math.random() * LOVE_PHRASES.length)],
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function resetHeartSimulation() {
  const surfacePts = buildHeartSurfacePoints(HEART_POINT_COUNT);

  // Shuffle so phrases collect organically across the whole 3D heart
  for (let i = surfacePts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [surfacePts[i], surfacePts[j]] = [surfacePts[j], surfacePts[i]];
  }

  heartParticles = surfacePts.map((pt, idx) => {
    const char = LOVE_PHRASES[idx % LOVE_PHRASES.length];

    // Staggered falling release over ~6.8 seconds
    const batchWave = idx / surfacePts.length;
    const releaseDelay = 0.08 + batchWave * 6.2 + Math.random() * 0.55;
    const fallDuration = 1.65 + Math.random() * 1.15;

    return {
      // 3D heart target coordinates
      tx: pt.x,
      ty: pt.y,
      tz: pt.z,
      nx: pt.nx,
      ny: pt.ny,
      nz: pt.nz,
      // Falling start (screen-space coords normalized so resizing works cleanly)
      startNormX: Math.random() * 1.1 - 0.05,
      startNormY: -0.06 - Math.random() * 0.18,
      swayAmp: 12 + Math.random() * 32,
      swayFreq: 1.4 + Math.random() * 2.0,
      swayPhase: Math.random() * Math.PI * 2,
      // Current animated state
      char,
      baseSize: (width < 640 ? 8.6 : 10.2) + Math.random() * 2.6,
      releaseDelay,
      fallDuration,
      state: "waiting", // waiting -> falling -> locked
      progress: 0,
      flash: 0,
      hueShift: Math.random(),
      isCore: false,
    };
  });

  // Add subtle inner glowing core specks so the heart feels luminous inside
  for (let i = 0; i < INNER_SPARK_COUNT; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const scale = 0.18 + Math.random() * 0.52;
    const x = Math.sin(phi) * Math.cos(theta) * scale;
    const y = Math.cos(phi) * scale * 0.85;
    const z = Math.sin(phi) * Math.sin(theta) * scale * 0.55;

    heartParticles.push({
      tx: x,
      ty: y,
      tz: z,
      nx: 0,
      ny: 0,
      nz: 1,
      startNormX: Math.random(),
      startNormY: -0.1 - Math.random() * 0.12,
      swayAmp: 20,
      swayFreq: 2,
      swayPhase: Math.random() * Math.PI * 2,
      char: i % 3 === 0 ? "✦" : "·",
      baseSize: 9 + Math.random() * 6,
      releaseDelay: 0.4 + Math.random() * 5.8,
      fallDuration: 1.5 + Math.random() * 1.1,
      state: "waiting",
      progress: 0,
      flash: 0,
      hueShift: Math.random(),
      isCore: true,
    });
  }

  burstSparks = [];
  collectedCount = 0;
  captionShown = false;
  elapsedTime = 0;
  startTime = performance.now();
  heartCaption.classList.remove("is-visible");
  hudStatus.classList.remove("is-hidden");
  statusText.textContent = "Gathering love... 0%";
}

/* Spawn tiny glowing baby-pink sparkle burst when a letter locks into the 3D heart */
function spawnArrivalBurst(sx, sy) {
  if (burstSparks.length > 140) return;
  const count = 2;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 16 + Math.random() * 34;
    burstSparks.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 1.8 + Math.random() * 1.4,
      size: 1.4 + Math.random() * 2,
    });
  }
}

/* Smooth easing helpers */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBackSoft(t) {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/* Project a 3D point with slow Y rotation + gentle X tilt */
function project3D(x, y, z, cosY, sinY, cosX, sinX, scale, cx, cy, perspective) {
  // Rotate around Y axis
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  // Rotate around X axis
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  const factor = perspective / (perspective - z2 * scale);
  return {
    sx: cx + x1 * scale * factor,
    sy: cy - y2 * scale * factor, // invert Y so heart lobes stay at top
    depth: z2,
    factor,
  };
}

function rotateNormalZ(nx, ny, nz, cosY, sinY, cosX, sinX) {
  const z1 = nx * sinY + nz * cosY;
  return ny * sinX + z1 * cosX;
}

/* Pointer drag-to-rotate interaction */
canvas.addEventListener("pointerdown", (e) => {
  isDragging = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  velY = 0;
  canvas.classList.add("is-dragging");
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;

  rotY += dx * 0.0068;
  velY = dx * 0.0068;
  targetRotX = Math.max(-0.55, Math.min(0.62, targetRotX + dy * 0.005));
});

function stopDrag(e) {
  if (!isDragging) return;
  isDragging = false;
  canvas.classList.remove("is-dragging");
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch (_) {}
}
canvas.addEventListener("pointerup", stopDrag);
canvas.addEventListener("pointercancel", stopDrag);

replayBtn.addEventListener("click", () => {
  resetHeartSimulation();
});

/* Main animation loop */
let lastFrame = performance.now();

function render(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  elapsedTime = (now - startTime) / 1000;

  // Smooth slow 3D rotation
  if (!isDragging) {
    rotY += autoSpinSpeed * dt + velY;
    velY *= Math.pow(0.06, dt); // silky momentum damping
  }
  const gentleTiltSway = Math.sin(elapsedTime * 0.55) * 0.05;
  rotX += (targetRotX + gentleTiltSway - rotX) * Math.min(1, dt * 4);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);

  const cx = width * 0.5;
  const cy = height * 0.485;
  const baseScale = Math.min(width, height) * 0.255;
  // Soft rhythmic heartbeat once heart starts forming
  const pulseStrength = Math.min(1, collectedCount / (HEART_POINT_COUNT * 0.65));
  const beatWave =
    Math.pow(Math.max(0, Math.sin(elapsedTime * 2.15)), 6) * 0.045 +
    Math.pow(Math.max(0, Math.sin(elapsedTime * 2.15 - 0.55)), 8) * 0.025;
  const scale = baseScale * (1 + beatWave * pulseStrength);
  const perspective = baseScale * 4.4;

  // Pure black night sky clear
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient pink aura centered behind the 3D heart
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const auraSize = baseScale * (3.7 + beatWave * 3.0 * pulseStrength);
  ctx.globalAlpha = 0.22 + 0.55 * pulseStrength;
  ctx.drawImage(coreAura, cx - auraSize * 0.5, cy - auraSize * 0.5, auraSize, auraSize);
  ctx.restore();

  // Twinkling distant pink stars
  for (let i = 0; i < starField.length; i++) {
    const s = starField[i];
    const alpha = 0.14 + 0.28 * (0.5 + 0.5 * Math.sin(elapsedTime * s.speed + s.twinkle));
    ctx.fillStyle = `rgba(255, 198, 226, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft background rain of baby-pink multilingual "love you" phrases
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < ambientRain.length; i++) {
    const r = ambientRain[i];
    r.y += r.speed * dt;
    r.x += Math.sin(elapsedTime * 0.8 + r.phase) * 10 * dt;
    if (r.y > height + 24) {
      r.y = -24;
      r.x = Math.random() * width;
      r.char = LOVE_PHRASES[Math.floor(Math.random() * LOVE_PHRASES.length)];
    }
    ctx.font = `600 ${r.size}px ${HEART_FONT_STACK}`;
    ctx.fillStyle = `rgba(255, 158, 206, ${r.alpha})`;
    ctx.fillText(r.char, r.x, r.y);
  }

  // Update & project all heart letter particles
  const drawList = [];
  let lockedSurfaceNow = 0;

  for (let i = 0; i < heartParticles.length; i++) {
    const p = heartParticles[i];
    if (elapsedTime < p.releaseDelay) continue;

    // Target 3D position projected into current rotated frame
    const proj = project3D(p.tx, p.ty, p.tz, cosY, sinY, cosX, sinX, scale, cx, cy, perspective);
    const nrz = p.isCore ? 0.5 : rotateNormalZ(p.nx, p.ny, p.nz, cosY, sinY, cosX, sinX);

    if (p.state === "waiting") {
      p.state = "falling";
      p.progress = 0;
    }

    let drawX = proj.sx;
    let drawY = proj.sy;
    let drawDepth = proj.depth;
    let drawFactor = proj.factor;
    let fallT = 1;

    if (p.state === "falling") {
      p.progress += dt / p.fallDuration;
      if (p.progress >= 1) {
        p.progress = 1;
        p.state = "locked";
        p.flash = 1.0;
        if (!p.isCore) {
          spawnArrivalBurst(proj.sx, proj.sy);
        }
      } else {
        fallT = p.progress;
        const startX = p.startNormX * width;
        const startY = p.startNormY * height;

        // First 65%: graceful gravity-like fall with swaying flutter
        // Last 35%: smooth magnetic curve into its exact 3D rotating heart slot
        const eased = easeInOutCubic(fallT);
        const curve = easeOutBackSoft(Math.min(1, fallT * 1.02));
        const swayEnvelope = Math.sin(fallT * Math.PI);
        const swayX = Math.sin(fallT * p.swayFreq * Math.PI + p.swayPhase) * p.swayAmp * swayEnvelope;

        drawX = startX + (proj.sx - startX) * curve + swayX;
        drawY = startY + (proj.sy - startY) * eased;
        drawDepth = -1.2 * (1 - eased) + proj.depth * eased;
        drawFactor = 0.9 + (proj.factor - 0.9) * eased;
      }
    }

    if (p.state === "locked") {
      if (!p.isCore) lockedSurfaceNow++;
      if (p.flash > 0) {
        p.flash = Math.max(0, p.flash - dt * 2.1);
      }
    }

    drawList.push({
      p,
      sx: drawX,
      sy: drawY,
      depth: drawDepth,
      factor: drawFactor,
      nrz,
      fallT,
    });
  }

  collectedCount = lockedSurfaceNow;

  // Update collecting indicator & reveal caption smoothly
  const pct = Math.min(100, Math.round((collectedCount / HEART_POINT_COUNT) * 100));
  if (pct >= 72 && !heartCaption.classList.contains("is-visible")) {
    heartCaption.classList.add("is-visible");
  }
  if (pct < 100) {
    statusText.textContent = `Gathering love... ${pct}%`;
  } else if (!captionShown) {
    captionShown = true;
    statusText.textContent = "Heart complete ♡";
    window.setTimeout(() => {
      if (captionShown) hudStatus.classList.add("is-hidden");
    }, 1800);
  }

  // Z-sort back to front so the 3D volume reads crystal clearly
  drawList.sort((a, b) => a.depth - b.depth);

  // Subtle upward shimmer wave flowing through the formed 3D heart
  const shimmerY = Math.sin(elapsedTime * 1.15) * 1.35;

  // PASS 1: Soft additive baby-pink bloom halos behind bright/front/rim letters
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    const { p, sx, sy, depth, factor, nrz } = item;

    const rimBoost = 1 - Math.abs(nrz); // glowing silhouette around edges of the 3D heart
    const frontFactor = Math.max(0, Math.min(1, (depth + 1.0) / 2.0));
    const shimmer = p.state === "locked" ? Math.exp(-Math.pow((p.ty - shimmerY) * 2.4, 2)) : 0;

    let glowAlpha = 0.06 + frontFactor * 0.16 + rimBoost * 0.13 + shimmer * 0.18 + p.flash * 0.55;
    if (p.isCore) glowAlpha = 0.14 + shimmer * 0.1;

    if (glowAlpha < 0.08) continue;

    const haloW = p.isCore
      ? p.baseSize * factor * 2.8
      : p.baseSize * factor * (p.flash > 0 ? 7.2 : 5.4);
    const haloH = p.baseSize * factor * (p.flash > 0 ? 4.2 : 2.9);
    const sprite = nrz > 0.35 || p.flash > 0.25 || rimBoost > 0.72 ? glowBright : glowSoft;
    ctx.globalAlpha = Math.min(0.95, glowAlpha * (p.state === "falling" ? 0.85 : 1));
    ctx.drawImage(sprite, sx - haloW * 0.5, sy - haloH * 0.5, haloW, haloH);
  }
  ctx.restore();

  // PASS 2: Crisp glowing baby-pink "love you" phrases
  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    const { p, sx, sy, depth, factor, nrz } = item;

    const frontFactor = Math.max(0, Math.min(1, (depth + 1.15) / 2.3));
    const rimBoost = Math.pow(1 - Math.abs(nrz), 1.6);
    const shimmer = p.state === "locked" ? Math.exp(-Math.pow((p.ty - shimmerY) * 2.4, 2)) : 0;

    const fontSize = Math.max(7.2, p.baseSize * factor * (p.state === "falling" ? 1.08 : 1.0) * (1 + p.flash * 0.28));
    ctx.font = `700 ${fontSize.toFixed(1)}px ${HEART_FONT_STACK}`;

    let alpha;
    let r = 255;
    let g = 165;
    let b = 212;

    if (p.isCore) {
      alpha = 0.35 + shimmer * 0.3;
      g = 198;
      b = 228;
    } else if (p.state === "falling") {
      // Falling letters look radiant and dreamy
      alpha = 0.72 + p.hueShift * 0.25;
      g = 192 + Math.floor(p.hueShift * 42);
      b = 224 + Math.floor(p.hueShift * 26);
    } else {
      // Locked on the rotating 3D heart: crisp 3D depth shading
      const lit = Math.min(1, 0.24 + frontFactor * 0.58 + rimBoost * 0.34 + shimmer * 0.35 + p.flash * 0.7);
      alpha = Math.min(1, 0.22 + frontFactor * 0.68 + rimBoost * 0.24 + p.flash * 0.55);

      // Baby pink palette from deep soft rose (back) -> glowing baby pink -> pearly blush-white (highlights/flash)
      r = 255;
      g = Math.round(108 + lit * 128);
      b = Math.round(176 + lit * 74);
    }

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fillText(p.char, sx, sy);
  }

  // PASS 3: Tiny arrival sparkle particles
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = burstSparks.length - 1; i >= 0; i--) {
    const sp = burstSparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= 0.94;
    sp.vy *= 0.94;
    sp.life -= sp.decay * dt;
    if (sp.life <= 0) {
      burstSparks.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `rgba(255, 224, 240, ${sp.life.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  requestAnimationFrame(render);
}

initStars();
initAmbientRain();
isInitialized = true;
resetHeartSimulation();
requestAnimationFrame(render);
