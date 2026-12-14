(() => {
  "use strict";

  const canvas = document.querySelector("#scene");
  const ctx = canvas.getContext("2d", { alpha: true });
  const controls = [...document.querySelectorAll(".scene-control")];
  const lightsButton = document.querySelector('[data-action="lights"]');
  const snowButton = document.querySelector('[data-action="snow"]');
  const musicButton = document.querySelector('[data-action="music"]');
  const resetButton = document.querySelector('[data-action="reset"]');
  const wishDialog = document.querySelector("#wishDialog");
  const wishForm = document.querySelector("#wishForm");
  const editWish = document.querySelector("#editWish");
  const closeDialog = document.querySelector("#closeDialog");
  const restoreWish = document.querySelector("#restoreWish");
  const recipientInput = document.querySelector("#recipientInput");
  const wishInput = document.querySelector("#wishInput");
  const senderInput = document.querySelector("#senderInput");
  const recipientValue = document.querySelector("#recipientValue");
  const wishValue = document.querySelector("#wishValue");
  const senderValue = document.querySelector("#senderValue");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (start, end, amount) => start + (end - start) * amount;

  function mulberry32(seed) {
    return function random() {
      let value = (seed += 0x6d2b79f5);
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  const random = mulberry32(20261225);
  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    time: 0,
    lastFrame: performance.now(),
    rotation: -0.32,
    tilt: -0.08,
    targetRotation: -0.32,
    targetTilt: -0.08,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    pointerX: 0,
    pointerY: 0,
    pointerStartX: 0,
    pointerStartY: 0,
    pointerStartRotation: 0,
    pointerStartTilt: 0,
    autoRotate: true,
    lightsOn: true,
    snowOn: true,
  };

  const stars = Array.from({ length: 190 }, () => ({
    x: random(),
    y: random() * 0.82,
    radius: 0.35 + random() * 1.05,
    alpha: 0.18 + random() * 0.52,
    phase: random() * TAU,
    speed: 0.0005 + random() * 0.0012,
  }));

  const snowflakes = Array.from({ length: 190 }, () => {
    const depth = random();
    return {
      x: random(),
      y: random(),
      radius: 0.45 + depth * 2.2,
      depth,
      speed: 0.012 + depth * 0.045,
      sway: 8 + random() * 24,
      phase: random() * TAU,
      spin: 0.25 + random() * 0.6,
    };
  });

  const needles = [];
  for (let branch = 0; branch < 285; branch += 1) {
    const heightBias = Math.pow(random(), 0.8);
    const y = -2.78 + heightBias * 5.55;
    const coneFactor = Math.pow(1 - heightBias, 1.03);
    const maxRadius = 2.24 * coneFactor + 0.035;
    const angle = random() * TAU;
    const branchLength = 2 + Math.floor(random() * 5);

    for (let leaf = 0; leaf < branchLength; leaf += 1) {
      const radius = maxRadius * (0.45 + (leaf / branchLength) * 0.6 + random() * 0.07);
      const angleJitter = (random() - 0.5) * 0.16;
      needles.push({
        x: Math.cos(angle + angleJitter) * radius,
        y: y + (random() - 0.5) * 0.14,
        z: Math.sin(angle + angleJitter) * radius,
        size: 1.1 + random() * 2.2,
        angle: angle + angleJitter,
        shade: random(),
        phase: random() * TAU,
      });
    }
  }

  for (let index = 0; index < 250; index += 1) {
    const heightBias = Math.pow(random(), 0.86);
    const y = -2.7 + heightBias * 5.45;
    const radius = (2.12 * Math.pow(1 - heightBias, 1.02) + 0.025) * (0.32 + random() * 0.68);
    const angle = random() * TAU;
    needles.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      size: 0.8 + random() * 1.6,
      angle,
      shade: random() * 0.8,
      phase: random() * TAU,
    });
  }

  const branchStrokes = [];
  for (let branch = 0; branch < 170; branch += 1) {
    const heightBias = Math.pow(random(), 0.82);
    const y = -2.74 + heightBias * 5.36;
    const maxRadius = 2.2 * Math.pow(1 - heightBias, 1.02);
    const angle = random() * TAU;
    const segmentCount = 5 + Math.floor(random() * 4);
    const points = [];

    for (let segment = 0; segment < segmentCount; segment += 1) {
      const progress = 0.16 + (segment / (segmentCount - 1)) * 0.84;
      const radius = maxRadius * progress * (0.95 + random() * 0.08);
      points.push({
        x: Math.cos(angle + (random() - 0.5) * 0.035) * radius,
        y: y - progress * progress * 0.12 + (random() - 0.5) * 0.035,
        z: Math.sin(angle + (random() - 0.5) * 0.035) * radius,
      });
    }

    for (let segment = 0; segment < points.length - 1; segment += 1) {
      branchStrokes.push({
        start: points[segment],
        end: points[segment + 1],
        shade: random(),
      });
    }
  }

  const lightColors = ["#4ef5d3", "#c8ff47", "#ff4f8b", "#ffb84a", "#dffdf1"];
  const lights = Array.from({ length: 112 }, (_, index) => {
    const progress = index / 111;
    const y = -2.77 + progress * 5.45;
    const radius = (2.17 * Math.pow(1 - progress, 1.03) + 0.055) * 0.96;
    const angle = progress * TAU * 6.8 + 0.25;
    return {
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      color: lightColors[index % lightColors.length],
      phase: random() * TAU,
      size: 0.72 + random() * 0.6,
    };
  });

  const baubleColors = [
    ["#c8ff47", "#315d18"],
    ["#4ef5d3", "#12675d"],
    ["#ff4f8b", "#65132e"],
    ["#ffb84a", "#744011"],
    ["#e9f5ed", "#526b60"],
  ];
  const baubles = Array.from({ length: 42 }, (_, index) => {
    const progress = 0.06 + Math.pow(random(), 0.74) * 0.91;
    const y = -2.7 + progress * 5.33;
    const radius = 2.18 * Math.pow(1 - progress, 1.04) * (0.86 + random() * 0.14);
    const angle = random() * TAU;
    return {
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      size: 0.052 + random() * 0.052,
      colors: baubleColors[index % baubleColors.length],
      phase: random() * TAU,
    };
  });

  const gifts = [
    { x: -1.72, z: 0.92, size: 0.64, height: 0.45, color: "#102a20", ribbon: "#c8ff47", tilt: -0.04 },
    { x: 1.54, z: 0.65, size: 0.78, height: 0.54, color: "#071c19", ribbon: "#4ef5d3", tilt: 0.05 },
    { x: 1.88, z: -0.42, size: 0.5, height: 0.36, color: "#25101b", ribbon: "#ff4f8b", tilt: -0.02 },
    { x: -1.35, z: -0.86, size: 0.46, height: 0.32, color: "#161d14", ribbon: "#ffb84a", tilt: 0.06 },
  ];

  const glowCache = new Map();
  const baubleCache = new Map();
  const bursts = [];
  const pointerTrail = [];

  function createGlowSprite(color) {
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    const spriteContext = sprite.getContext("2d");
    const gradient = spriteContext.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.98)");
    gradient.addColorStop(0.12, color);
    gradient.addColorStop(0.32, color);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    spriteContext.globalAlpha = 0.9;
    spriteContext.fillStyle = gradient;
    spriteContext.fillRect(0, 0, 64, 64);
    return sprite;
  }

  function createBaubleSprite(colors) {
    const spriteSize = 96;
    const sprite = document.createElement("canvas");
    sprite.width = spriteSize;
    sprite.height = spriteSize;
    const spriteContext = sprite.getContext("2d");
    const gradient = spriteContext.createRadialGradient(34, 30, 2, 48, 48, 42);
    gradient.addColorStop(0, "#fff9e9");
    gradient.addColorStop(0.09, colors[0]);
    gradient.addColorStop(0.68, colors[0]);
    gradient.addColorStop(1, colors[1]);
    spriteContext.shadowColor = colors[0];
    spriteContext.shadowBlur = 16;
    spriteContext.fillStyle = gradient;
    spriteContext.beginPath();
    spriteContext.arc(48, 48, 34, 0, TAU);
    spriteContext.fill();
    spriteContext.shadowBlur = 0;
    spriteContext.strokeStyle = "rgba(255,255,255,0.45)";
    spriteContext.lineWidth = 1.3;
    spriteContext.beginPath();
    spriteContext.arc(48, 48, 33, 0, TAU);
    spriteContext.stroke();
    spriteContext.fillStyle = "rgba(255,255,255,0.7)";
    spriteContext.beginPath();
    spriteContext.ellipse(36, 29, 7, 4, -0.6, 0, TAU);
    spriteContext.fill();
    return sprite;
  }

  lightColors.forEach((color) => glowCache.set(color, createGlowSprite(color)));
  glowCache.set("#ffe3a1", createGlowSprite("#ffe3a1"));
  baubleColors.forEach((colors) => baubleCache.set(colors.join("-"), createBaubleSprite(colors)));

  function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function project(point, scale, centerX, centerY) {
    const cosRotation = Math.cos(state.rotation);
    const sinRotation = Math.sin(state.rotation);
    const cosTilt = Math.cos(state.tilt);
    const sinTilt = Math.sin(state.tilt);

    const rotatedX = point.x * cosRotation + point.z * sinRotation;
    const rotatedZ = -point.x * sinRotation + point.z * cosRotation;
    const tiltedY = point.y * cosTilt - rotatedZ * sinTilt;
    const depth = point.y * sinTilt + rotatedZ * cosTilt;
    const perspective = 10.8 / (10.8 + depth);

    return {
      x: centerX + rotatedX * perspective * scale,
      y: centerY - tiltedY * perspective * scale,
      perspective,
      depth,
    };
  }

  function drawStars(time) {
    let starIndex = 0;
    for (const star of stars) {
      const twinkle = 0.64 + Math.sin(time * star.speed + star.phase) * 0.36;
      const x = star.x * state.width;
      const y = star.y * state.height;
      const tint =
        star.phase > 5.4
          ? "255, 79, 139"
          : starIndex % 6 === 0
            ? "200, 255, 71"
            : "111, 235, 205";
      ctx.fillStyle = `rgba(${tint}, ${star.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, TAU);
      ctx.fill();
      starIndex += 1;
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(200, 255, 71, 0.66)";
    for (let index = 0; index < 7; index += 1) {
      const star = stars[index * 23];
      const x = star.x * state.width;
      const y = star.y * state.height;
      const pulse = 0.5 + Math.sin(time * 0.0014 + index) * 0.5;
      const length = 2.5 + pulse * 3;
      ctx.globalAlpha = 0.18 + pulse * 0.26;
      ctx.fillRect(x - length, y, length * 2, 0.7);
      ctx.fillRect(x, y - length, 0.7, length * 2);
    }
    ctx.restore();
  }

  function updateSnow(delta, time) {
    if (!state.snowOn) return;
    for (const flake of snowflakes) {
      flake.y += flake.speed * delta * 0.001;
      flake.x += Math.sin(time * 0.0004 + flake.phase) * flake.sway * delta * 0.000003;
      if (flake.y > 1.04) {
        flake.y = -0.04;
        flake.x = random();
      }
      if (flake.x > 1.03) flake.x = -0.03;
      if (flake.x < -0.03) flake.x = 1.03;
    }
  }

  function drawSnow(foreground, time) {
    if (!state.snowOn) return;
    for (const flake of snowflakes) {
      const isForeground = flake.depth > 0.66;
      if (isForeground !== foreground) continue;

      const x = flake.x * state.width + Math.sin(time * 0.0005 + flake.phase) * flake.sway;
      const y = flake.y * state.height;
      const alpha = foreground ? 0.28 + flake.depth * 0.48 : 0.12 + flake.depth * 0.35;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.00012 * flake.spin + flake.phase);
      ctx.fillStyle =
        flake.depth > 0.82
          ? `rgba(200, 255, 71, ${alpha})`
          : `rgba(117, 238, 211, ${alpha * 0.75})`;
      ctx.fillRect(-flake.radius, -flake.radius, flake.radius * 2, flake.radius * 2);

      if (flake.depth > 0.88) {
        ctx.strokeStyle = `rgba(78, 245, 211, ${alpha * 0.55})`;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-flake.radius * 1.8, 0);
        ctx.lineTo(flake.radius * 1.8, 0);
        ctx.moveTo(0, -flake.radius * 1.8);
        ctx.lineTo(0, flake.radius * 1.8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawGround(time, scale, centerX, centerY) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const groundY = centerY + scale * 2.82;
    const radiusX = scale * 2.6;
    const radiusY = scale * 0.34;
    const gradient = ctx.createRadialGradient(centerX, groundY, 0, centerX, groundY, radiusX);
    gradient.addColorStop(0, "rgba(78, 245, 211, 0.18)");
    gradient.addColorStop(0.38, "rgba(35, 139, 101, 0.075)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(centerX, groundY, radiusX, radiusY, 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = "rgba(78, 245, 211, 0.17)";
    ctx.lineWidth = 0.8;
    for (let ring = 0; ring < 4; ring += 1) {
      ctx.setLineDash(ring % 2 === 0 ? [] : [2, 7]);
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        groundY + ring * scale * 0.035,
        scale * (1.78 + ring * 0.24),
        scale * (0.17 + ring * 0.025),
        0,
        0,
        TAU,
      );
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (let spoke = 0; spoke < 12; spoke += 1) {
      const angle = (spoke / 12) * TAU + time * 0.00002;
      ctx.strokeStyle = "rgba(78, 245, 211, 0.07)";
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(angle) * scale * 0.55, groundY + Math.sin(angle) * scale * 0.06);
      ctx.lineTo(centerX + Math.cos(angle) * scale * 2.5, groundY + Math.sin(angle) * scale * 0.28);
      ctx.stroke();
    }

    for (let index = 0; index < 17; index += 1) {
      const angle = (index / 17) * TAU + time * 0.00002;
      const x = centerX + Math.cos(angle) * scale * 1.84;
      const y = groundY + Math.sin(angle) * scale * 0.18;
      const pulse = 0.28 + Math.sin(time * 0.0018 + index) * 0.18;
      ctx.fillStyle = index % 3 === 0 ? `rgba(200, 255, 71, ${pulse})` : `rgba(78, 245, 211, ${pulse})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOrbitalRings(scale, centerX, centerY, time) {
    const orbitY = centerY + scale * 1.38;
    const rings = [
      { x: 2.78, y: 0.35, offset: 0, color: "78, 245, 211", speed: 0.00024 },
      { x: 2.42, y: 0.26, offset: 1.45, color: "200, 255, 71", speed: -0.00031 },
      { x: 3.14, y: 0.43, offset: 2.8, color: "255, 79, 139", speed: 0.00018 },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const ring of rings) {
      const radiusX = scale * ring.x;
      const radiusY = scale * ring.y;
      const ringCenterY = orbitY + ring.offset * scale * 0.08;

      ctx.strokeStyle = `rgba(${ring.color}, 0.12)`;
      ctx.lineWidth = 0.8;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.ellipse(centerX, ringCenterY, radiusX, radiusY, 0, 0, TAU);
      ctx.stroke();

      const head = time * ring.speed;
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(${ring.color}, 0.6)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(centerX, ringCenterY, radiusX, radiusY, 0, head, head + Math.PI * 0.62);
      ctx.stroke();

      const satelliteX = centerX + Math.cos(head + Math.PI * 0.62) * radiusX;
      const satelliteY = ringCenterY + Math.sin(head + Math.PI * 0.62) * radiusY;
      ctx.fillStyle = `rgba(${ring.color}, 0.9)`;
      ctx.shadowColor = `rgba(${ring.color}, 0.85)`;
      ctx.shadowBlur = 10;
      ctx.fillRect(satelliteX - 1.7, satelliteY - 1.7, 3.4, 3.4);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawHologramFrame(scale, centerX, centerY, time) {
    const left = centerX - scale * 2.55;
    const right = centerX + scale * 2.55;
    const top = centerY - scale * 3.18;
    const bottom = centerY + scale * 3.0;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(78, 245, 211, 0.18)";
    ctx.fillStyle = "rgba(78, 245, 211, 0.48)";
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1, 6]);
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.moveTo(right, top);
    ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let index = 0; index < 13; index += 1) {
      const y = top + ((bottom - top) / 12) * index;
      const tick = index % 3 === 0 ? scale * 0.12 : scale * 0.06;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + tick, y);
      ctx.moveTo(right, y);
      ctx.lineTo(right - tick, y);
      ctx.stroke();
    }

    ctx.font = '7px "Cascadia Mono", Consolas, monospace';
    ctx.fillText("CORE // NOEL-25", left, top - scale * 0.14);
    const scanValue = String(80 + Math.round(Math.sin(time * 0.0012) * 9)).padStart(2, "0");
    ctx.fillText(`SYNC ${scanValue}%`, right - scale * 0.78, top - scale * 0.14);
    ctx.fillText("HOLOGRAM / ACTIVE", left, bottom + scale * 0.18);

    const reticleX = centerX + scale * 2.78;
    const reticleY = centerY - scale * 1.38;
    ctx.strokeStyle = "rgba(200, 255, 71, 0.28)";
    ctx.beginPath();
    ctx.arc(reticleX, reticleY, scale * 0.14, 0, TAU);
    ctx.moveTo(reticleX - scale * 0.2, reticleY);
    ctx.lineTo(reticleX + scale * 0.2, reticleY);
    ctx.moveTo(reticleX, reticleY - scale * 0.2);
    ctx.lineTo(reticleX, reticleY + scale * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTreeBody(scale, centerX, centerY, time) {
    const top = centerY - 3.02 * scale;
    const base = centerY + 2.82 * scale;
    const treeHeight = base - top;
    const maxWidth = 2.2 * scale;
    const rows = 10;

    ctx.save();
    const silhouette = new Path2D();
    silhouette.moveTo(centerX, top);

    for (let row = 1; row <= rows; row += 1) {
      const progress = row / rows;
      const y = top + treeHeight * progress;
      const width = maxWidth * Math.pow(progress, 0.94) * (0.94 + Math.sin(row * 2.1) * 0.025);
      silhouette.lineTo(centerX + width, y - treeHeight * 0.03);
      silhouette.lineTo(centerX + width * 0.72, y + treeHeight * 0.045);
    }

    silhouette.lineTo(centerX, base);

    for (let row = rows; row >= 1; row -= 1) {
      const progress = row / rows;
      const y = top + treeHeight * progress;
      const width = maxWidth * Math.pow(progress, 0.94) * (0.94 + Math.sin(row * 2.1) * 0.025);
      silhouette.lineTo(centerX - width * 0.72, y + treeHeight * 0.045);
      silhouette.lineTo(centerX - width, y - treeHeight * 0.03);
    }

    silhouette.closePath();
    const bodyGradient = ctx.createLinearGradient(centerX, top, centerX, base);
    bodyGradient.addColorStop(0, "rgba(29, 118, 83, 0.08)");
    bodyGradient.addColorStop(0.52, "rgba(8, 59, 41, 0.27)");
    bodyGradient.addColorStop(1, "rgba(2, 24, 15, 0.47)");
    ctx.fillStyle = bodyGradient;
    ctx.fill(silhouette);

    ctx.save();
    ctx.clip(silhouette);
    const interiorGlow = ctx.createRadialGradient(
      centerX - scale * 0.2,
      centerY,
      0,
      centerX,
      centerY,
      maxWidth,
    );
    interiorGlow.addColorStop(0, "rgba(78, 245, 211, 0.16)");
    interiorGlow.addColorStop(0.58, "rgba(34, 148, 105, 0.065)");
    interiorGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = interiorGlow;
    ctx.fillRect(centerX - maxWidth, top, maxWidth * 2, treeHeight);

    ctx.globalCompositeOperation = "lighter";
    for (let y = top; y <= base; y += Math.max(8, scale * 0.11)) {
      ctx.strokeStyle = "rgba(78, 245, 211, 0.045)";
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(centerX - maxWidth, y);
      ctx.lineTo(centerX + maxWidth, y);
      ctx.stroke();
    }

    for (let x = -2; x <= 2; x += 1) {
      ctx.strokeStyle = "rgba(200, 255, 71, 0.025)";
      ctx.beginPath();
      ctx.moveTo(centerX + x * scale * 0.55, top);
      ctx.lineTo(centerX + x * scale * 0.55, base);
      ctx.stroke();
    }

    const scanProgress = (time * 0.000075) % 1;
    const scanY = top + treeHeight * scanProgress;
    const scanGradient = ctx.createLinearGradient(0, scanY - scale * 0.18, 0, scanY + scale * 0.18);
    scanGradient.addColorStop(0, "rgba(78, 245, 211, 0)");
    scanGradient.addColorStop(0.5, "rgba(78, 245, 211, 0.09)");
    scanGradient.addColorStop(1, "rgba(200, 255, 71, 0)");
    ctx.fillStyle = scanGradient;
    ctx.fillRect(centerX - maxWidth, scanY - scale * 0.18, maxWidth * 2, scale * 0.36);
    ctx.fillStyle = "rgba(200, 255, 71, 0.58)";
    ctx.fillRect(centerX - maxWidth, scanY, maxWidth * 2, 0.7);
    ctx.restore();

    ctx.strokeStyle = "rgba(78, 245, 211, 0.28)";
    ctx.lineWidth = 0.9;
    ctx.setLineDash([3, 7]);
    ctx.stroke(silhouette);
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(200, 255, 71, 0.45)";
    ctx.beginPath();
    ctx.moveTo(centerX, top);
    ctx.lineTo(centerX, base);
    ctx.stroke();
    ctx.restore();
  }

  function drawNeedles(scale, centerX, centerY, time) {
    const sortedBranches = branchStrokes
      .map((branch) => {
        const start = project(branch.start, scale, centerX, centerY);
        const end = project(branch.end, scale, centerX, centerY);
        return { branch, start, end, depth: (start.depth + end.depth) / 2 };
      })
      .sort((a, b) => a.depth - b.depth);

    for (const item of sortedBranches) {
      const { branch, start, end } = item;
      const alpha = clamp(0.4 - item.depth * 0.08, 0.12, 0.54);
      const red = Math.round(26 + branch.shade * 31);
      const green = Math.round(128 + branch.shade * 84);
      const blue = Math.round(94 + branch.shade * 61);
      ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${alpha})`;
      ctx.lineWidth = clamp(0.66 * start.perspective, 0.42, 0.9);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }

    const sortedNeedles = needles
      .map((needle) => ({ needle, point: project(needle, scale, centerX, centerY) }))
      .sort((a, b) => a.point.depth - b.point.depth);

    for (const item of sortedNeedles) {
      const { needle, point } = item;
      const depthAlpha = clamp(0.72 - point.depth * 0.13, 0.24, 0.94);
      const red = Math.round(28 + needle.shade * 57);
      const green = Math.round(149 + needle.shade * 91);
      const blue = Math.round(111 + needle.shade * 80);
      const twinkle = 0.82 + Math.sin(time * 0.0011 + needle.phase) * 0.18;
      const length = (1.15 + needle.size * 1.85) * point.perspective * Math.sqrt(scale / 100);
      const direction = needle.angle + state.rotation;

      ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${depthAlpha * twinkle})`;
      ctx.lineWidth = clamp(0.68 * point.perspective, 0.46, 1.08);
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(
        point.x + Math.cos(direction) * length,
        point.y + Math.sin(direction) * length * 0.52,
      );
      ctx.stroke();

      if (point.depth < -0.28 && needle.shade > 0.72) {
        ctx.fillStyle = needle.shade > 0.9 ? "rgba(200, 255, 71, 0.66)" : "rgba(78, 245, 211, 0.46)";
        ctx.fillRect(point.x - 0.55, point.y - 0.55, 1.4, 1.4);
      }
    }
  }

  function drawLights(scale, centerX, centerY, time) {
    if (!state.lightsOn) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const light of lights) {
      const point = project(light, scale, centerX, centerY);
      const pulse = 0.56 + Math.sin(time * 0.0021 + light.phase) * 0.24;
      const frontBoost = clamp(0.7 - point.depth * 0.16, 0.5, 1.12);
      const glowSize = scale * 0.13 * light.size * point.perspective * (0.86 + pulse * 0.2);
      const sprite = glowCache.get(light.color);
      ctx.globalAlpha = clamp(pulse * frontBoost, 0.14, 0.7);
      ctx.drawImage(sprite, point.x - glowSize, point.y - glowSize, glowSize * 2, glowSize * 2);
      ctx.globalAlpha = clamp(0.48 + pulse * 0.42, 0.3, 0.95);
      ctx.fillStyle = light.color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(0.8, scale * 0.014 * point.perspective), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = clamp(0.2 + pulse * 0.22, 0.15, 0.5);
      ctx.strokeStyle = light.color;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(2.2, scale * 0.028 * point.perspective), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBaubles(scale, centerX, centerY, time) {
    const sortedBaubles = baubles
      .map((bauble) => ({ bauble, point: project(bauble, scale, centerX, centerY) }))
      .sort((a, b) => a.point.depth - b.point.depth);

    for (const item of sortedBaubles) {
      const { bauble, point } = item;
      const sprite = baubleCache.get(bauble.colors.join("-"));
      const size = bauble.size * scale * point.perspective * (1 + Math.sin(time * 0.001 + bauble.phase) * 0.015);
      ctx.globalAlpha = clamp(0.84 - point.depth * 0.1, 0.54, 1);
      ctx.drawImage(sprite, point.x - size, point.y - size, size * 2, size * 2);
      ctx.globalAlpha *= 0.55;
      ctx.strokeStyle = bauble.colors[0];
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - size * 1.25);
      ctx.lineTo(point.x + size * 1.08, point.y);
      ctx.lineTo(point.x, point.y + size * 1.25);
      ctx.lineTo(point.x - size * 1.08, point.y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(scale, centerX, centerY, time) {
    const starPoint = project({ x: 0, y: 3.02, z: 0 }, scale, centerX, centerY);
    const pulse = 0.83 + Math.sin(time * 0.0022) * 0.12;
    const size = scale * 0.17 * pulse;
    const glow = glowCache.get("#c8ff47");

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.58;
    ctx.drawImage(glow, starPoint.x - size * 2.7, starPoint.y - size * 2.7, size * 5.4, size * 5.4);

    ctx.translate(starPoint.x, starPoint.y);
    ctx.rotate(Math.sin(time * 0.00035) * 0.04);
    ctx.fillStyle = "rgba(200, 255, 71, 0.12)";
    ctx.strokeStyle = "#c8ff47";
    ctx.shadowColor = "rgba(200, 255, 71, 0.9)";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let pointIndex = 0; pointIndex < 16; pointIndex += 1) {
      const radius = pointIndex % 2 === 0 ? size : size * 0.23;
      const angle = -Math.PI / 2 + (pointIndex * Math.PI) / 8;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (pointIndex === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, size * 1.45, 0, TAU);
    ctx.lineWidth = 0.7;
    ctx.setLineDash([2, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-size * 2.25, 0);
    ctx.lineTo(size * 2.25, 0);
    ctx.moveTo(0, -size * 2.25);
    ctx.lineTo(0, size * 2.25);
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#efffd1";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.13, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawGifts(scale, centerX, centerY) {
    const sortedGifts = gifts
      .map((gift) => ({ gift, point: project({ x: gift.x, y: -2.83 + gift.height / 2, z: gift.z }, scale, centerX, centerY) }))
      .sort((a, b) => a.point.depth - b.point.depth);

    for (const item of sortedGifts) {
      const { gift, point } = item;
      const width = gift.size * scale * point.perspective;
      const height = gift.height * scale * point.perspective;
      const x = point.x - width / 2;
      const y = point.y - height / 2;

      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(gift.tilt);

      ctx.globalAlpha = 0.62;
      ctx.fillStyle = gift.color;
      ctx.fillRect(-width / 2, -height / 2, width, height);

      ctx.globalAlpha = 0.32;
      ctx.fillStyle = "rgba(78, 245, 211, 0.3)";
      ctx.beginPath();
      ctx.moveTo(-width / 2, -height / 2);
      ctx.lineTo(width * 0.04, -height / 2 - height * 0.13);
      ctx.lineTo(width / 2, -height / 2);
      ctx.lineTo(width / 2, -height * 0.28);
      ctx.lineTo(-width / 2, -height * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = gift.ribbon;
      ctx.lineWidth = 0.9;
      ctx.shadowColor = gift.ribbon;
      ctx.shadowBlur = 8;
      ctx.strokeRect(-width / 2, -height / 2, width, height);
      ctx.fillStyle = gift.ribbon;
      ctx.fillRect(-width * 0.045, -height / 2, width * 0.09, height);
      ctx.globalAlpha = 0.64;
      ctx.fillRect(-width / 2, -height * 0.08, width, height * 0.1);

      ctx.globalAlpha = 0.85;
      ctx.fillStyle = gift.ribbon;
      ctx.beginPath();
      ctx.ellipse(-width * 0.1, -height * 0.55, width * 0.12, height * 0.08, -0.5, 0, TAU);
      ctx.ellipse(width * 0.1, -height * 0.55, width * 0.12, height * 0.08, 0.5, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  function drawBursts(delta) {
    for (let index = bursts.length - 1; index >= 0; index -= 1) {
      const burst = bursts[index];
      burst.life -= delta;
      if (burst.life <= 0) {
        bursts.splice(index, 1);
        continue;
      }
      burst.x += burst.vx * delta * 0.06;
      burst.y += burst.vy * delta * 0.06;
      burst.vy += 0.00035 * delta;
      const alpha = clamp(burst.life / burst.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = burst.color;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, burst.size * alpha, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPointerTrail(delta) {
    for (let index = pointerTrail.length - 1; index >= 0; index -= 1) {
      const particle = pointerTrail[index];
      particle.life -= delta;
      if (particle.life <= 0) {
        pointerTrail.splice(index, 1);
        continue;
      }
      particle.y -= delta * 0.008;
      ctx.globalAlpha = clamp(particle.life / 550, 0, 1) * 0.55;
      ctx.fillStyle = "#c8ff47";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function renderScene(delta) {
    state.time += delta;
    ctx.clearRect(0, 0, state.width, state.height);

    if (!state.dragging && state.autoRotate && !reducedMotion) {
      state.targetRotation += delta * 0.00009;
    }

    const ease = 1 - Math.pow(0.001, delta / 1000);
    state.rotation = lerp(state.rotation, state.targetRotation, ease);
    state.tilt = lerp(state.tilt, state.targetTilt, ease);
    state.zoom = lerp(state.zoom, state.targetZoom, ease);

    updateSnow(delta, state.time);
    drawStars(state.time);
    drawSnow(false, state.time);

    const topReserve =
      state.width < 700
        ? state.height < 740
          ? 208
          : 226
        : state.height < 760
          ? 238
          : 292;
    const bottomReserve = state.width < 700 ? 178 : 70;
    const availableHeight = state.height - topReserve - bottomReserve;
    const scale = Math.min(state.width / 5.6, availableHeight / 6.15) * state.zoom;
    const centerX = state.width * (state.width < 700 ? 0.5 : 0.53);
    const centerY = topReserve + scale * 3.02;

    drawGround(state.time, scale, centerX, centerY);
    drawOrbitalRings(scale, centerX, centerY, state.time);
    drawGifts(scale, centerX, centerY);
    drawTreeBody(scale, centerX, centerY, state.time);
    drawNeedles(scale, centerX, centerY, state.time);
    drawLights(scale, centerX, centerY, state.time);
    drawBaubles(scale, centerX, centerY, state.time);
    drawHologramFrame(scale, centerX, centerY, state.time);
    drawStar(scale, centerX, centerY, state.time);
    drawBursts(delta);
    drawSnow(true, state.time);
    drawPointerTrail(delta);
  }

  function animate(now) {
    const delta = Math.min(now - state.lastFrame, 40);
    state.lastFrame = now;
    renderScene(delta);
    requestAnimationFrame(animate);
  }

  function createBurst(x, y, amount = 28) {
    const colors = ["#c8ff47", "#4ef5d3", "#ff4f8b", "#ffb84a", "#efffd1"];
    for (let index = 0; index < amount; index += 1) {
      const angle = random() * TAU;
      const speed = 0.35 + random() * 1.65;
      const life = 650 + random() * 720;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.25,
        size: 0.8 + random() * 2.2,
        life,
        maxLife: life,
        color: colors[index % colors.length],
      });
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    state.dragging = true;
    state.autoRotate = false;
    state.pointerStartX = event.clientX;
    state.pointerStartY = event.clientY;
    state.pointerStartRotation = state.targetRotation;
    state.pointerStartTilt = state.targetTilt;
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;

    if (state.dragging) {
      const deltaX = event.clientX - state.pointerStartX;
      const deltaY = event.clientY - state.pointerStartY;
      state.targetRotation = state.pointerStartRotation + deltaX * 0.007;
      state.targetTilt = clamp(state.pointerStartTilt - deltaY * 0.0045, -0.28, 0.22);
      return;
    }

    if (Math.random() > 0.64) {
      pointerTrail.push({
        x: event.clientX + (random() - 0.5) * 14,
        y: event.clientY + (random() - 0.5) * 14,
        size: 0.55 + random() * 1.25,
        life: 420 + random() * 260,
      });
    }
  });

  function releasePointer(event) {
    if (!state.dragging) return;
    state.dragging = false;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    window.setTimeout(() => {
      if (!state.dragging) state.autoRotate = true;
    }, 1800);
  }

  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", () => {
    if (!state.dragging) pointerTrail.length = 0;
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      state.targetZoom = clamp(state.targetZoom - event.deltaY * 0.0007, 0.82, 1.22);
    },
    { passive: false },
  );

  canvas.addEventListener("dblclick", (event) => {
    resetView();
    createBurst(event.clientX, event.clientY, 36);
  });

  canvas.addEventListener("click", (event) => {
    createBurst(event.clientX, event.clientY, 18);
  });

  function resetView() {
    state.targetRotation = -0.32;
    state.targetTilt = -0.08;
    state.targetZoom = 1;
    state.autoRotate = true;
  }

  lightsButton.addEventListener("click", () => {
    state.lightsOn = !state.lightsOn;
    lightsButton.classList.toggle("is-active", state.lightsOn);
    lightsButton.setAttribute("aria-pressed", String(state.lightsOn));
    lightsButton.dataset.tooltip = state.lightsOn ? "关闭灯光" : "点亮灯光";
    if (state.lightsOn) createBurst(state.width / 2, state.height * 0.22, 34);
  });

  snowButton.addEventListener("click", () => {
    state.snowOn = !state.snowOn;
    snowButton.classList.toggle("is-active", state.snowOn);
    snowButton.setAttribute("aria-pressed", String(state.snowOn));
    snowButton.dataset.tooltip = state.snowOn ? "关闭飘雪" : "开启飘雪";
  });

  resetButton.addEventListener("click", () => {
    resetView();
    createBurst(state.width / 2, state.height * 0.37, 24);
  });

  class MusicBox {
    constructor() {
      this.context = null;
      this.master = null;
      this.timer = null;
      this.step = 0;
      this.playing = false;
      this.melody = [
        [659.25, 0.24],
        [659.25, 0.24],
        [659.25, 0.52],
        [0, 0.2],
        [659.25, 0.24],
        [659.25, 0.24],
        [659.25, 0.52],
        [0, 0.2],
        [659.25, 0.24],
        [783.99, 0.24],
        [523.25, 0.38],
        [587.33, 0.24],
        [659.25, 0.76],
        [0, 0.24],
        [698.46, 0.24],
        [698.46, 0.24],
        [698.46, 0.38],
        [698.46, 0.24],
        [698.46, 0.24],
        [659.25, 0.24],
        [659.25, 0.24],
        [659.25, 0.2],
        [659.25, 0.2],
        [587.33, 0.24],
        [587.33, 0.24],
        [659.25, 0.24],
        [587.33, 0.44],
        [783.99, 0.44],
        [0, 0.55],
      ];
      this.bass = [
        [261.63, 0.7],
        [329.63, 0.7],
        [261.63, 0.7],
        [349.23, 0.7],
        [261.63, 0.7],
        [293.66, 0.7],
        [329.63, 0.7],
        [261.63, 0.7],
      ];
    }

    ensureContext() {
      if (this.context) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.18;
      this.master.connect(this.context.destination);
    }

    playTone(frequency, duration, startTime, type = "sine", volume = 0.16) {
      if (!frequency) return;
      const oscillator = this.context.createOscillator();
      const harmonic = this.context.createOscillator();
      const gain = this.context.createGain();
      const harmonicGain = this.context.createGain();
      const attack = Math.min(0.035, duration * 0.18);
      const releaseStart = startTime + Math.max(attack, duration * 0.55);
      const endTime = startTime + duration;

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startTime);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(frequency * 2.01, startTime);
      harmonicGain.gain.value = 0.14;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(volume, startTime + attack);
      gain.gain.setValueAtTime(volume, releaseStart);
      gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      oscillator.connect(gain);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(this.master);
      oscillator.start(startTime);
      harmonic.start(startTime);
      oscillator.stop(endTime + 0.02);
      harmonic.stop(endTime + 0.02);
    }

    scheduleStep() {
      if (!this.playing) return;
      const [frequency, length] = this.melody[this.step % this.melody.length];
      const start = this.context.currentTime + 0.035;
      this.playTone(frequency, length, start, "sine", 0.2);

      if (this.step % 4 === 0) {
        const [bassFrequency] = this.bass[Math.floor(this.step / 4) % this.bass.length];
        this.playTone(bassFrequency, 1.35, start, "triangle", 0.055);
      }

      const delay = Math.max(150, length * 1000);
      this.timer = window.setTimeout(() => {
        this.step += 1;
        this.scheduleStep();
      }, delay);
    }

    async toggle() {
      this.ensureContext();
      if (this.context.state === "suspended") await this.context.resume();

      if (this.playing) {
        this.stop();
        return false;
      }

      this.playing = true;
      this.step = 0;
      this.scheduleStep();
      return true;
    }

    stop() {
      this.playing = false;
      window.clearTimeout(this.timer);
    }
  }

  const musicBox = new MusicBox();
  musicButton.addEventListener("click", async () => {
    const playing = await musicBox.toggle();
    musicButton.classList.toggle("is-active", playing);
    musicButton.setAttribute("aria-pressed", String(playing));
    musicButton.dataset.tooltip = playing ? "暂停音乐" : "播放音乐";
    if (playing) createBurst(state.width / 2, state.height * 0.3, 22);
  });

  window.addEventListener("keydown", (event) => {
    if (wishDialog.open) return;
    if (event.key === "ArrowLeft") state.targetRotation -= 0.12;
    if (event.key === "ArrowRight") state.targetRotation += 0.12;
    if (event.key === "ArrowUp") state.targetZoom = clamp(state.targetZoom + 0.05, 0.82, 1.22);
    if (event.key === "ArrowDown") state.targetZoom = clamp(state.targetZoom - 0.05, 0.82, 1.22);
    if (event.key.toLowerCase() === "r") resetView();
  });

  const defaultWish = {
    recipient: "YOU",
    wish: "愿这个冬天，所有期待都有回音，所有归途都有灯火。",
    sender: "圣诞老人",
  };

  function readWish() {
    try {
      const stored = JSON.parse(window.localStorage.getItem("christmas-wish-2026"));
      return stored ? { ...defaultWish, ...stored } : { ...defaultWish };
    } catch {
      return { ...defaultWish };
    }
  }

  function applyWish(wish) {
    recipientValue.textContent = wish.recipient || "YOU";
    wishValue.textContent = wish.wish || defaultWish.wish;
    senderValue.textContent = wish.sender || "圣诞老人";
    recipientInput.value = wish.recipient || "";
    wishInput.value = wish.wish || "";
    senderInput.value = wish.sender || "";
  }

  function saveWish(wish) {
    try {
      window.localStorage.setItem("christmas-wish-2026", JSON.stringify(wish));
    } catch {
      // The card still updates when storage is unavailable.
    }
  }

  applyWish(readWish());

  editWish.addEventListener("click", () => {
    wishDialog.showModal();
    window.setTimeout(() => wishInput.focus(), 80);
  });

  closeDialog.addEventListener("click", () => wishDialog.close());

  wishDialog.addEventListener("click", (event) => {
    if (event.target === wishDialog) wishDialog.close();
  });

  wishForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const wish = {
      recipient: recipientInput.value.trim() || "YOU",
      wish: wishInput.value.trim() || defaultWish.wish,
      sender: senderInput.value.trim() || "圣诞老人",
    };
    applyWish(wish);
    saveWish(wish);
    wishDialog.close();
    createBurst(state.width / 2, state.height * 0.34, 50);
  });

  restoreWish.addEventListener("click", () => {
    applyWish(defaultWish);
    saveWish(defaultWish);
  });

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    state.lastFrame = performance.now();
    if (document.hidden && musicBox.playing) {
      musicBox.stop();
      musicButton.classList.remove("is-active");
      musicButton.setAttribute("aria-pressed", "false");
      musicButton.dataset.tooltip = "播放音乐";
    }
  });

  resize();
  requestAnimationFrame(animate);
})();
