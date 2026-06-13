"use strict";

var Logic = require("./js/logic");
var CloudState = require("./js/cloud-state");
var CloudConfig = require("./js/cloud-config");
var SessionUI = require("./js/session-ui");

var GAME_ID = "wechat-mini-circuit-forge";
var STORAGE_KEY = "wechat-mini-circuit-forge-state-v1";
var PI2 = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getWx() {
  return typeof wx !== "undefined" ? wx : null;
}

function safe(fn, fallback) {
  try {
    return fn();
  } catch (err) {
    return fallback;
  }
}

function getSystemInfo(wxApi) {
  var info = wxApi && wxApi.getSystemInfoSync ? safe(function () { return wxApi.getSystemInfoSync(); }, null) : null;
  info = info || {};
  return {
    width: clamp(Number(info.windowWidth) || 390, 280, 1200),
    height: clamp(Number(info.windowHeight) || 720, 420, 1600),
    dpr: clamp(Number(info.pixelRatio) || 1, 1, 4)
  };
}

function createCanvas(wxApi) {
  if (wxApi && wxApi.createCanvas) return wxApi.createCanvas();
  return { width: 390, height: 720, getContext: function () { return null; } };
}

function call(ctx, name, args) {
  if (ctx && typeof ctx[name] === "function") return ctx[name].apply(ctx, args || []);
  return undefined;
}

function setFont(ctx, size, weight) {
  ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px sans-serif";
}

function measure(ctx, value) {
  if (ctx && typeof ctx.measureText === "function") return ctx.measureText(String(value)).width;
  return String(value).length * 8;
}

function text(ctx, value, x, y, options) {
  options = options || {};
  var size = options.size || 14;
  var min = options.minSize || 9;
  setFont(ctx, size, options.weight || "600");
  while (size > min && measure(ctx, value) > (options.maxWidth || 9999)) {
    size -= 1;
    setFont(ctx, size, options.weight || "600");
  }
  ctx.fillStyle = options.color || "#E6FFFB";
  ctx.textAlign = options.align || "left";
  ctx.textBaseline = options.baseline || "middle";
  call(ctx, "fillText", [String(value), x, y]);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  call(ctx, "beginPath");
  if (ctx && typeof ctx.moveTo === "function" && typeof ctx.quadraticCurveTo === "function") {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    call(ctx, "rect", [x, y, w, h]);
  }
  call(ctx, "closePath");
}

function fillRound(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, r);
  call(ctx, "fill");
}

function strokeRound(ctx, x, y, w, h, r, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 1;
  roundRect(ctx, x, y, w, h, r);
  call(ctx, "stroke");
}

function computeLayout(width, height) {
  var pad = clamp(width * 0.045, 14, 24);
  var headerH = clamp(height * 0.15, 96, 128);
  var footerH = clamp(height * 0.18, 122, 156);
  var boardSize = Math.min(width - pad * 2, height - headerH - footerH);
  var boardX = (width - boardSize) / 2;
  var boardY = headerH + Math.max(0, (height - headerH - footerH - boardSize) / 2);
  var cell = boardSize / Logic.SIZE;
  var controlsY = boardY + boardSize + 18;
  var gap = 8;
  var buttonW = (width - pad * 2 - gap * 2) / 3;
  return {
    width: width,
    height: height,
    pad: pad,
    boardX: boardX,
    boardY: boardY,
    boardSize: boardSize,
    cell: cell,
    buttons: [
      { id: "reset", label: "Reset", x: pad, y: controlsY, w: buttonW, h: 48 },
      { id: "level", label: "Level", x: pad + buttonW + gap, y: controlsY, w: buttonW, h: 48 },
      { id: "next", label: "Next", x: pad + (buttonW + gap) * 2, y: controlsY, w: buttonW, h: 48 }
    ]
  };
}

function cellFromPoint(layout, x, y) {
  if (x < layout.boardX || x > layout.boardX + layout.boardSize || y < layout.boardY || y > layout.boardY + layout.boardSize) return null;
  return {
    x: clamp(Math.floor((x - layout.boardX) / layout.cell), 0, Logic.SIZE - 1),
    y: clamp(Math.floor((y - layout.boardY) / layout.cell), 0, Logic.SIZE - 1)
  };
}

function buttonFromPoint(layout, x, y) {
  for (var i = 0; i < layout.buttons.length; i += 1) {
    var button = layout.buttons[i];
    if (x >= button.x && y >= button.y && x <= button.x + button.w && y <= button.y + button.h) return button.id;
  }
  return "";
}

function drawBackground(ctx, layout) {
  var gradient = ctx && typeof ctx.createLinearGradient === "function" ? ctx.createLinearGradient(0, 0, 0, layout.height) : null;
  if (gradient && gradient.addColorStop) {
    gradient.addColorStop(0, "#061316");
    gradient.addColorStop(0.52, "#102A28");
    gradient.addColorStop(1, "#151820");
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = "#071013";
  }
  call(ctx, "fillRect", [0, 0, layout.width, layout.height]);
}

function drawHud(ctx, state, layout) {
  var level = Logic.LEVELS[state.levelIndex];
  var best = state.best[level.id] || 0;
  text(ctx, "Circuit Forge", layout.pad, 30, { size: 24, weight: "900", maxWidth: layout.width * 0.58 });
  text(ctx, level.title, layout.width - layout.pad, 30, { size: 14, align: "right", color: "#99F6E4", maxWidth: layout.width * 0.38 });
  text(ctx, "Moves " + state.moves + "  Par " + level.par + "  Best " + (best || "-"), layout.pad, 62, { size: 14, color: "#CFFAFE", maxWidth: layout.width - layout.pad * 2 });
  text(ctx, "Receivers " + state.poweredSinks + "/" + state.sinks + "  " + state.message, layout.pad, 86, { size: 13, color: "#E2E8F0", maxWidth: layout.width - layout.pad * 2 });
}

function drawPort(ctx, cx, cy, radius, direction, powered) {
  var len = radius * 0.86;
  var endX = cx + Logic.DIRS[direction].x * len;
  var endY = cy + Logic.DIRS[direction].y * len;
  ctx.strokeStyle = powered ? "#FDE68A" : "#7DD3FC";
  ctx.lineWidth = powered ? 7 : 5;
  ctx.lineCap = "round";
  call(ctx, "beginPath");
  call(ctx, "moveTo", [cx, cy]);
  call(ctx, "lineTo", [endX, endY]);
  call(ctx, "stroke");
}

function drawTileSymbol(ctx, tile, cx, cy, radius) {
  if (tile.type === "empty") return;
  if (tile.type === "source") {
    ctx.fillStyle = tile.powered ? "#FDE68A" : "#67E8F9";
    call(ctx, "beginPath");
    call(ctx, "arc", [cx, cy, radius * 0.3, 0, PI2]);
    call(ctx, "fill");
  } else if (tile.type === "sink") {
    strokeRound(ctx, cx - radius * 0.32, cy - radius * 0.32, radius * 0.64, radius * 0.64, 6, tile.powered ? "#FDE68A" : "#CBD5E1", 3);
  } else {
    ctx.fillStyle = tile.powered ? "#FDE68A" : "#A7F3D0";
    call(ctx, "beginPath");
    call(ctx, "arc", [cx, cy, radius * 0.16, 0, PI2]);
    call(ctx, "fill");
  }
  var ports = Logic.tilePorts(tile);
  for (var i = 0; i < ports.length; i += 1) drawPort(ctx, cx, cy, radius, ports[i], tile.powered);
}

function drawBoard(ctx, state, layout) {
  fillRound(ctx, layout.boardX - 4, layout.boardY - 4, layout.boardSize + 8, layout.boardSize + 8, 8, "rgba(2,6,23,0.46)");
  for (var y = 0; y < Logic.SIZE; y += 1) {
    for (var x = 0; x < Logic.SIZE; x += 1) {
      var tile = state.board[y][x];
      var tx = layout.boardX + x * layout.cell;
      var ty = layout.boardY + y * layout.cell;
      var inset = 3;
      var color = tile.type === "empty" ? "rgba(15,23,42,0.5)" : tile.powered ? "rgba(250,204,21,0.18)" : "rgba(20,184,166,0.14)";
      fillRound(ctx, tx + inset, ty + inset, layout.cell - inset * 2, layout.cell - inset * 2, 7, color);
      strokeRound(ctx, tx + inset, ty + inset, layout.cell - inset * 2, layout.cell - inset * 2, 7, tile.powered ? "#FACC15" : "rgba(148,163,184,0.34)", tile.powered ? 2 : 1);
      drawTileSymbol(ctx, tile, tx + layout.cell / 2, ty + layout.cell / 2, layout.cell * 0.36);
    }
  }
}

function drawControls(ctx, state, layout) {
  for (var i = 0; i < layout.buttons.length; i += 1) {
    var button = layout.buttons[i];
    var label = button.label;
    if (button.id === "next" && state.phase !== "solved") label = "Lock";
    fillRound(ctx, button.x, button.y, button.w, button.h, 8, button.id === "next" && state.phase === "solved" ? "#FACC15" : "#E2E8F0");
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, { size: 15, weight: "900", align: "center", color: "#0F172A", maxWidth: button.w - 12 });
  }
}

function drawSolved(ctx, state, layout) {
  if (state.phase !== "solved") return;
  var w = layout.width - layout.pad * 2;
  var y = layout.boardY + layout.boardSize * 0.38;
  fillRound(ctx, layout.pad, y, w, 94, 8, "rgba(240,253,250,0.94)");
  text(ctx, "Grid Online", layout.width / 2, y + 32, { size: 22, weight: "900", align: "center", color: "#0F172A", maxWidth: w - 24 });
  text(ctx, "Score " + state.score + " / Moves " + state.moves, layout.width / 2, y + 64, { size: 14, weight: "800", align: "center", color: "#115E59", maxWidth: w - 24 });
}

function render(ctx, state, layout, cloudStatus) {
  drawBackground(ctx, layout);
  drawHud(ctx, state, layout);
  drawBoard(ctx, state, layout);
  drawControls(ctx, state, layout);
  drawSolved(ctx, state, layout);
  SessionUI.draw(ctx, layout, cloudStatus || {});
}

function extractTouch(event) {
  var touch = event && event.changedTouches && event.changedTouches[0] || event && event.touches && event.touches[0] || event;
  if (!touch) return null;
  var x = Number(touch.clientX);
  var y = Number(touch.clientY);
  if (!isFinite(x) || !isFinite(y)) return null;
  return { x: x, y: y };
}

function saveState(wxApi, state, cloudSync) {
  if (state && typeof state === "object") state._clientUpdatedAt = Date.now();
  if (wxApi && wxApi.setStorageSync) safe(function () { wxApi.setStorageSync(STORAGE_KEY, state); }, null);
  if (cloudSync && typeof cloudSync.save === "function") cloudSync.save(state);
}

function loadState(wxApi) {
  if (!wxApi || !wxApi.getStorageSync) return Logic.startLevel(0);
  var stored = safe(function () { return wxApi.getStorageSync(STORAGE_KEY); }, null);
  return stored ? Logic.sanitizeState(stored) : Logic.startLevel(0);
}

function scheduleFrame(canvas, wxApi, cb) {
  if (canvas && typeof canvas.requestAnimationFrame === "function") return canvas.requestAnimationFrame(cb);
  if (wxApi && typeof wxApi.requestAnimationFrame === "function") return wxApi.requestAnimationFrame(cb);
  if (typeof requestAnimationFrame !== "undefined") return requestAnimationFrame(cb);
  return setTimeout(function () { cb(Date.now()); }, 16);
}

function createRuntime(options) {
  options = options || {};
  var wxApi = options.wx || getWx();
  var canvas = options.canvas || createCanvas(wxApi);
  var ctx = canvas.getContext && canvas.getContext("2d");
  var system = getSystemInfo(wxApi);
  var runtime = {
    wx: wxApi,
    canvas: canvas,
    ctx: ctx,
    state: options.state ? Logic.sanitizeState(options.state) : loadState(wxApi),
    layout: computeLayout(system.width, system.height),
    lastFrame: 0,
    stopped: false,
    cloudSync: null
  };
  runtime.cloudSync = CloudState.create({
    wx: wxApi,
    gameId: GAME_ID,
    storageKey: STORAGE_KEY,
    env: CloudConfig.envId,
    sanitize: Logic.sanitizeState
  });

  function resize() {
    system = getSystemInfo(wxApi);
    canvas.width = Math.floor(system.width * system.dpr);
    canvas.height = Math.floor(system.height * system.dpr);
    if (canvas.style) {
      canvas.style.width = system.width + "px";
      canvas.style.height = system.height + "px";
    }
    ctx = canvas.getContext && canvas.getContext("2d");
    runtime.ctx = ctx;
    if (ctx && typeof ctx.setTransform === "function") ctx.setTransform(system.dpr, 0, 0, system.dpr, 0, 0);
    else if (ctx && typeof ctx.scale === "function") ctx.scale(system.dpr, system.dpr);
    runtime.layout = computeLayout(system.width, system.height);
  }

  function redraw() {
    if (runtime.ctx) render(runtime.ctx, runtime.state, runtime.layout, runtime.cloudSync && runtime.cloudSync.getStatus());
  }

  function applyRemoteState(remoteState) {
    if (!remoteState) return;
    var remoteStamp = Number(remoteState._clientUpdatedAt) || 0;
    var localStamp = Number(runtime.state && runtime.state._clientUpdatedAt) || 0;
    if (localStamp && remoteStamp && remoteStamp < localStamp) return;
    runtime.state = Logic.sanitizeState(remoteState);
    saveState(wxApi, runtime.state, null);
    redraw();
  }

  function commit(nextState) {
    runtime.state = Logic.sanitizeState(nextState);
    saveState(wxApi, runtime.state, runtime.cloudSync);
    redraw();
  }

  function handleButton(id) {
    if (id === "reset") commit(Logic.resetLevel(runtime.state));
    else if (id === "level") commit(Logic.selectLevel(runtime.state, 1));
    else if (id === "next" && runtime.state.phase === "solved") commit(Logic.nextLevel(runtime.state));
  }

  function tap(point) {
    if (runtime.cloudSync && SessionUI.hit(runtime.layout, point.x, point.y)) {
      runtime.cloudSync.requestUserProfile(CloudConfig.profileDesc, redraw);
      return;
    }

    var button = buttonFromPoint(runtime.layout, point.x, point.y);
    if (button) {
      handleButton(button);
      return;
    }
    var cell = cellFromPoint(runtime.layout, point.x, point.y);
    if (cell) commit(Logic.rotateTile(runtime.state, cell.x, cell.y));
  }

  function onTouchEnd(event) {
    var point = extractTouch(event);
    if (point) tap(point);
  }

  function loop(now) {
    if (runtime.stopped) return;
    runtime.lastFrame = Number(now) || Date.now();
    redraw();
    scheduleFrame(canvas, wxApi, loop);
  }

  function bind() {
    if (wxApi && wxApi.onTouchEnd) wxApi.onTouchEnd(onTouchEnd);
    else if (canvas && canvas.addEventListener) canvas.addEventListener("pointerup", onTouchEnd);
    if (wxApi && wxApi.onHide) wxApi.onHide(function () { saveState(wxApi, runtime.state, runtime.cloudSync); });
    if (wxApi && wxApi.onShow) wxApi.onShow(function () {
      if (runtime.cloudSync && runtime.cloudSync.load(function (remoteState) {
        if (remoteState) applyRemoteState(remoteState);
        else {
          runtime.state = loadState(wxApi);
          redraw();
        }
      })) return;
      runtime.state = loadState(wxApi);
      redraw();
    });
    if (wxApi && wxApi.onWindowResize) wxApi.onWindowResize(function () { resize(); redraw(); });
  }

  resize();
  bind();
  redraw();
  if (runtime.cloudSync) runtime.cloudSync.start(applyRemoteState);
  if (options.autoLoop !== false) scheduleFrame(canvas, wxApi, loop);
  runtime.tap = tap;
  runtime.redraw = redraw;
  runtime.stop = function () { runtime.stopped = true; };
  return runtime;
}

if (getWx() && getWx().createCanvas) createRuntime();

if (typeof module !== "undefined") {
  module.exports = {
    STORAGE_KEY: STORAGE_KEY,
    computeLayout: computeLayout,
    cellFromPoint: cellFromPoint,
    buttonFromPoint: buttonFromPoint,
    render: render,
    createRuntime: createRuntime
  };
}
