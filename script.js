const canvas = document.getElementById("powerCanvas");
const ctx = canvas.getContext("2d");

const matrixInputs = {
  a: document.getElementById("aInput"),
  b: document.getElementById("bInput"),
  c: document.getElementById("cInput"),
  d: document.getElementById("dInput"),
  speed: document.getElementById("speedSlider"),
};

const labels = {
  speed: document.getElementById("speedValue"),
  lambda1: document.getElementById("lambda1"),
  lambda2: document.getElementById("lambda2"),
  ratio: document.getElementById("ratio"),
  iteration: document.getElementById("iteration"),
  row1: document.getElementById("matrixRow1"),
  row2: document.getElementById("matrixRow2"),
  x0: document.getElementById("x0Value"),
};

const controls = {
  showEigen: document.getElementById("eigenToggle"),
  showTrails: document.getElementById("trailToggle"),
  play: document.getElementById("playBtn"),
  randomize: document.getElementById("randomizeBtn"),
  reset: document.getElementById("resetBtn"),
};

const state = {
  matrix: { a: 2, b: 1, c: 0.6, d: 1.2 },
  eigen: null,
  initial: randomUnitVector(),
  current: null,
  from: null,
  transformed: null,
  to: null,
  progress: 0,
  iteration: 0,
  trail: [],
  scale: 1,
  origin: { x: 0, y: 0 },
  width: 0,
  height: 0,
  lastTime: 0,
  dragging: false,
  playing: true,
};

state.current = { ...state.initial };

function multiply(matrix, vector) {
  return {
    x: matrix.a * vector.x + matrix.b * vector.y,
    y: matrix.c * vector.x + matrix.d * vector.y,
  };
}

function length(vector) {
  return Math.hypot(vector.x, vector.y);
}

function normalize(vector) {
  const mag = length(vector);
  if (mag < 1e-8) return { x: 1, y: 0 };
  return { x: vector.x / mag, y: vector.y / mag };
}

function randomUnitVector() {
  const angle = Math.random() * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVector(a, b, t) {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "n/a";
  return Math.abs(value) >= 100 ? value.toPrecision(3) : value.toFixed(3);
}

function eigenvalues(matrix) {
  const trace = matrix.a + matrix.d;
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  const discriminant = trace * trace - 4 * determinant;

  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    return [
      { re: (trace + root) / 2, im: 0 },
      { re: (trace - root) / 2, im: 0 },
    ].sort((x, y) => Math.hypot(y.re, y.im) - Math.hypot(x.re, x.im));
  }

  const real = trace / 2;
  const imag = Math.sqrt(-discriminant) / 2;
  return [
    { re: real, im: imag },
    { re: real, im: -imag },
  ];
}

function eigenvectorFor(matrix, lambda) {
  if (Math.abs(lambda.im) > 1e-8) return null;
  const m00 = matrix.a - lambda.re;
  const m11 = matrix.d - lambda.re;
  const first = normalize({ x: matrix.b, y: -m00 });
  const second = normalize({ x: -m11, y: matrix.c });
  return length({ x: matrix.b, y: -m00 }) > length({ x: -m11, y: matrix.c }) ? first : second;
}

function refreshEigen() {
  const values = eigenvalues(state.matrix);
  const dominant = values[0];
  const secondary = values[1];
  const ratio = Math.hypot(secondary.re, secondary.im) / Math.max(Math.hypot(dominant.re, dominant.im), 1e-8);

  state.eigen = {
    dominant,
    secondary,
    ratio,
    direction: eigenvectorFor(state.matrix, dominant),
    secondaryDirection: eigenvectorFor(state.matrix, secondary),
    complex: Math.abs(dominant.im) > 1e-8 || Math.abs(secondary.im) > 1e-8,
  };

  labels.lambda1.textContent = dominant.im ? `${formatNumber(dominant.re)} + ${formatNumber(dominant.im)}i` : formatNumber(dominant.re);
  labels.lambda2.textContent = secondary.im ? `${formatNumber(secondary.re)} - ${formatNumber(Math.abs(secondary.im))}i` : formatNumber(secondary.re);
  labels.ratio.textContent = formatNumber(ratio);
}

function syncLabels() {
  labels.speed.textContent = `${Number(matrixInputs.speed.value).toFixed(2)}x`;
  labels.row1.innerHTML = `[${state.matrix.a.toFixed(2)}&nbsp;&nbsp;${state.matrix.b.toFixed(2)}]`;
  labels.row2.innerHTML = `[${state.matrix.c.toFixed(2)}&nbsp;&nbsp;${state.matrix.d.toFixed(2)}]`;
  labels.iteration.textContent = state.iteration.toString();
  labels.x0.textContent = `x0 = (${state.initial.x.toFixed(3)}, ${state.initial.y.toFixed(3)})`;
}

function setPlaying(playing) {
  state.playing = playing;
  controls.play.textContent = state.playing ? "Pause" : "Play";
  controls.play.setAttribute("aria-pressed", state.playing.toString());
}

function hasReachedDominantDirection() {
  if (state.iteration < 3 || state.eigen.complex || !state.eigen.direction) return false;
  const alignment = Math.abs(state.current.x * state.eigen.direction.x + state.current.y * state.eigen.direction.y);
  return alignment > 0.9995;
}

function startIteration(keepCount = true) {
  state.from = { ...state.current };
  // Power Method core: multiply the current unit vector by A, then normalize
  // that transformed vector to become the next iterate on the unit circle.
  state.transformed = multiply(state.matrix, state.from);
  state.to = normalize(state.transformed);
  state.progress = 0;
  if (!keepCount) state.iteration = 0;
}

function resetVector(vector = randomUnitVector()) {
  state.initial = normalize(vector);
  state.current = { ...state.initial };
  state.trail = [];
  startIteration(false);
  syncLabels();
}

function updateMatrixFromInputs() {
  state.matrix = {
    a: Number(matrixInputs.a.value) || 0,
    b: Number(matrixInputs.b.value) || 0,
    c: Number(matrixInputs.c.value) || 0,
    d: Number(matrixInputs.d.value) || 0,
  };
  refreshEigen();
  state.trail = [];
  startIteration(false);
  setPlaying(true);
  syncLabels();
}

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = rect.width;
  state.height = rect.height;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.origin = { x: rect.width / 2, y: rect.height / 2 };
  state.scale = Math.min(rect.width, rect.height) * 0.3;
}

function worldToScreen(vector) {
  return {
    x: state.origin.x + vector.x * state.scale,
    y: state.origin.y - vector.y * state.scale,
  };
}

function screenToWorld(point) {
  return {
    x: (point.x - state.origin.x) / state.scale,
    y: -(point.y - state.origin.y) / state.scale,
  };
}

function drawLine(from, to, color, width = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

function drawArrow(vector, color, width, label, glow = 0) {
  const start = worldToScreen({ x: 0, y: 0 });
  const end = worldToScreen(vector);
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const head = 13;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 7), end.y - head * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 7), end.y - head * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.shadowBlur = 0;
    ctx.font = "600 13px Inter, sans-serif";
    ctx.fillText(label, end.x + 10 * Math.cos(angle) + 8, end.y + 10 * Math.sin(angle) - 8);
  }
  ctx.restore();
}

function drawGrid() {
  ctx.clearRect(0, 0, state.width, state.height);
  ctx.save();
  ctx.lineWidth = 1;

  const unit = state.scale;
  const xMin = Math.floor(-state.origin.x / unit) - 1;
  const xMax = Math.ceil((state.width - state.origin.x) / unit) + 1;
  const yMin = Math.floor(-(state.height - state.origin.y) / unit) - 1;
  const yMax = Math.ceil(state.origin.y / unit) + 1;

  ctx.strokeStyle = "rgba(255,255,255,0.055)";
  for (let x = xMin; x <= xMax; x += 0.5) {
    const sx = state.origin.x + x * unit;
    drawLine({ x: sx, y: 0 }, { x: sx, y: state.height }, "rgba(255,255,255,0.045)", 1);
  }
  for (let y = yMin; y <= yMax; y += 0.5) {
    const sy = state.origin.y - y * unit;
    drawLine({ x: 0, y: sy }, { x: state.width, y: sy }, "rgba(255,255,255,0.045)", 1);
  }

  const xAxisA = worldToScreen({ x: xMin, y: 0 });
  const xAxisB = worldToScreen({ x: xMax, y: 0 });
  const yAxisA = worldToScreen({ x: 0, y: yMin });
  const yAxisB = worldToScreen({ x: 0, y: yMax });
  drawLine(xAxisA, xAxisB, "rgba(238,244,255,0.28)", 1.2);
  drawLine(yAxisA, yAxisB, "rgba(238,244,255,0.28)", 1.2);

  ctx.strokeStyle = "rgba(238,244,255,0.24)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(state.origin.x, state.origin.y, state.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPhasePortrait() {
  const points = [];
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
    const p = { x: Math.cos(angle), y: Math.sin(angle) };
    const q = normalize(multiply(state.matrix, p));
    points.push([p, q]);
  }

  for (const [p, q] of points) {
    const start = worldToScreen({ x: p.x * 0.78, y: p.y * 0.78 });
    const end = worldToScreen({ x: lerp(p.x, q.x, 0.42) * 0.92, y: lerp(p.y, q.y, 0.42) * 0.92 });
    drawLine(start, end, "rgba(100,227,255,0.16)", 1.4);
  }
}

function drawEigenDirections() {
  if (!controls.showEigen.checked || state.eigen.complex || !state.eigen.direction) return;
  const dominant = state.eigen.direction;
  const secondary = state.eigen.secondaryDirection;

  drawInfiniteDirection(dominant, "rgba(131,242,143,0.86)", 2.2, "dominant");
  if (secondary) drawInfiniteDirection(secondary, "rgba(255,107,203,0.32)", 1.4, "");
}

function drawInfiniteDirection(vector, color, width, label) {
  const span = Math.max(state.width, state.height) / state.scale;
  const a = worldToScreen({ x: -vector.x * span, y: -vector.y * span });
  const b = worldToScreen({ x: vector.x * span, y: vector.y * span });
  ctx.save();
  ctx.setLineDash([8, 10]);
  drawLine(a, b, color, width);
  ctx.setLineDash([]);
  if (label) {
    const end = worldToScreen({ x: vector.x * 1.18, y: vector.y * 1.18 });
    ctx.fillStyle = color;
    ctx.font = "700 12px Inter, sans-serif";
    ctx.fillText(label, end.x + 10, end.y - 10);
  }
  ctx.restore();
}

function drawTrail() {
  if (!controls.showTrails.checked || state.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < state.trail.length; i++) {
    const alpha = i / state.trail.length;
    const p0 = worldToScreen(state.trail[i - 1]);
    const p1 = worldToScreen(state.trail[i]);
    drawLine(p0, p1, `rgba(255,200,87,${0.05 + alpha * 0.28})`, 2 + alpha * 2);
  }
  ctx.restore();
}

function draw() {
  drawGrid();
  drawPhasePortrait();
  drawEigenDirections();
  drawTrail();

  const phase = easeInOut(state.progress);
  const active = phase < 0.5
    ? lerpVector(state.from, state.transformed, phase * 2)
    : lerpVector(state.transformed, state.to, (phase - 0.5) * 2);
  const normalizedGhost = normalize(state.transformed);

  drawArrow(state.transformed, "rgba(255,107,203,0.54)", 2, "A x", 14);
  drawArrow(normalizedGhost, "rgba(255,200,87,0.46)", 1.4, "", 8);
  drawArrow(active, "#64e3ff", 4.2, "x", 24);

  const tip = worldToScreen(active);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.shadowColor = "#64e3ff";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function step(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const delta = Math.min((timestamp - state.lastTime) / 1000, 0.05);
  state.lastTime = timestamp;

  if (state.playing && !state.dragging) {
    state.progress += delta * Number(matrixInputs.speed.value) * 0.62;
    if (state.progress >= 1) {
      // Commit x_(k+1) = A x_k / ||A x_k|| after the interpolation completes.
      state.current = { ...state.to };
      state.trail.push({ ...state.current });
      if (state.trail.length > 54) state.trail.shift();
      state.iteration += 1;
      labels.iteration.textContent = state.iteration.toString();
      if (hasReachedDominantDirection()) {
        setPlaying(false);
      } else {
        startIteration(true);
      }
    }
  }

  draw();
  requestAnimationFrame(step);
}

function randomizeMatrix() {
  const theta = Math.random() * Math.PI;
  const lambda1 = (Math.random() < 0.5 ? -1 : 1) * (1.35 + Math.random() * 1.45);
  const lambda2 = (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * Math.min(1.05, Math.abs(lambda1) * 0.7));
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const a = lambda1 * cos * cos + lambda2 * sin * sin;
  const b = (lambda1 - lambda2) * cos * sin;
  const d = lambda1 * sin * sin + lambda2 * cos * cos;
  matrixInputs.a.value = a.toFixed(2);
  matrixInputs.b.value = b.toFixed(2);
  matrixInputs.c.value = b.toFixed(2);
  matrixInputs.d.value = d.toFixed(2);
  updateMatrixFromInputs();
  setPlaying(true);
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function beginDrag(event) {
  state.dragging = true;
  canvas.classList.add("dragging");
  canvas.setPointerCapture(event.pointerId);
  dragVector(event);
}

function dragVector(event) {
  if (!state.dragging) return;
  const world = screenToWorld(pointerPosition(event));
  resetVector(world);
}

function endDrag(event) {
  state.dragging = false;
  canvas.classList.remove("dragging");
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}

for (const key of ["a", "b", "c", "d"]) {
  matrixInputs[key].addEventListener("input", updateMatrixFromInputs);
}
matrixInputs.speed.addEventListener("input", syncLabels);
controls.randomize.addEventListener("click", randomizeMatrix);
controls.reset.addEventListener("click", () => {
  resetVector();
  setPlaying(true);
});
controls.play.addEventListener("click", () => {
  setPlaying(!state.playing);
});
canvas.addEventListener("pointerdown", beginDrag);
canvas.addEventListener("pointermove", dragVector);
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
window.addEventListener("resize", resize);

refreshEigen();
syncLabels();
resize();
startIteration(false);
requestAnimationFrame(step);
