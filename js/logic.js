"use strict";

var SIZE = 6;
var DIRS = [
  { x: 0, y: -1, opposite: 2 },
  { x: 1, y: 0, opposite: 3 },
  { x: 0, y: 1, opposite: 0 },
  { x: -1, y: 0, opposite: 1 }
];

var PORTS = {
  empty: [],
  block: [],
  line: [0, 2],
  bend: [0, 1],
  tee: [0, 1, 2],
  cross: [0, 1, 2, 3]
};

var LEVELS = [
  { id: "arc", title: "Starter Arc", par: 10, build: buildArcLevel },
  { id: "relay", title: "Relay Spine", par: 15, build: buildRelayLevel },
  { id: "fork", title: "Twin Receiver", par: 18, build: buildForkLevel }
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function number(value, fallback) {
  value = Number(value);
  if (isFinite(value)) return value;
  fallback = Number(fallback);
  return isFinite(fallback) ? fallback : 0;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeRotation(value) {
  return ((Math.floor(number(value, 0)) % 4) + 4) % 4;
}

function makeTile(type, rotation, locked) {
  return {
    type: type || "empty",
    rotation: normalizeRotation(rotation),
    targetRotation: normalizeRotation(rotation),
    locked: !!locked,
    powered: false
  };
}

function blankBoard() {
  var board = [];
  for (var y = 0; y < SIZE; y += 1) {
    var row = [];
    for (var x = 0; x < SIZE; x += 1) row.push(makeTile("empty", 0, true));
    board.push(row);
  }
  return board;
}

function place(board, x, y, type, rotation, locked) {
  board[y][x] = makeTile(type, rotation, locked);
}

function addDecoys(board, levelIndex) {
  var decoys = [
    [1, 0, "bend", 0],
    [4, 0, "line", 1],
    [0, 4, "tee", 2],
    [5, 5, "bend", 1],
    [2, 5, "line", 0]
  ];
  for (var i = 0; i < decoys.length; i += 1) {
    var item = decoys[(i + levelIndex) % decoys.length];
    if (board[item[1]][item[0]].type === "empty") place(board, item[0], item[1], item[2], item[3], false);
  }
}

function buildArcLevel() {
  var board = blankBoard();
  place(board, 0, 2, "source", 1, true);
  place(board, 1, 2, "line", 1, false);
  place(board, 2, 2, "line", 1, false);
  place(board, 3, 2, "line", 1, false);
  place(board, 4, 2, "line", 1, false);
  place(board, 5, 2, "sink", 3, true);
  addDecoys(board, 0);
  return board;
}

function buildRelayLevel() {
  var board = blankBoard();
  place(board, 0, 3, "source", 1, true);
  place(board, 1, 3, "line", 1, false);
  place(board, 2, 3, "bend", 3, false);
  place(board, 2, 2, "line", 0, false);
  place(board, 2, 1, "bend", 1, false);
  place(board, 3, 1, "line", 1, false);
  place(board, 4, 1, "bend", 2, false);
  place(board, 4, 2, "line", 0, false);
  place(board, 4, 3, "tee", 3, false);
  place(board, 5, 3, "sink", 3, true);
  addDecoys(board, 1);
  return board;
}

function buildForkLevel() {
  var board = blankBoard();
  place(board, 3, 5, "source", 0, true);
  place(board, 3, 4, "line", 0, false);
  place(board, 3, 3, "tee", 0, false);
  place(board, 3, 2, "line", 0, false);
  place(board, 3, 1, "sink", 2, true);
  place(board, 4, 3, "line", 1, false);
  place(board, 5, 3, "sink", 3, true);
  place(board, 1, 1, "bend", 0, false);
  place(board, 1, 4, "tee", 1, false);
  place(board, 5, 0, "line", 0, false);
  return board;
}

function tilePorts(tile) {
  if (!tile || tile.type === "empty" || tile.type === "block") return [];
  if (tile.type === "source" || tile.type === "sink") return [normalizeRotation(tile.rotation)];
  var base = PORTS[tile.type] || [];
  var rotation = normalizeRotation(tile.rotation);
  return base.map(function (port) {
    return (port + rotation) % 4;
  }).sort();
}

function hasPort(tile, direction) {
  var ports = tilePorts(tile);
  for (var i = 0; i < ports.length; i += 1) {
    if (ports[i] === direction) return true;
  }
  return false;
}

function eachTile(board, callback) {
  for (var y = 0; y < SIZE; y += 1) {
    for (var x = 0; x < SIZE; x += 1) callback(board[y][x], x, y);
  }
}

function findSources(board) {
  var sources = [];
  eachTile(board, function (tile, x, y) {
    if (tile.type === "source") sources.push({ x: x, y: y });
  });
  return sources;
}

function evaluateBoard(board) {
  var nextBoard = clone(board);
  eachTile(nextBoard, function (tile) {
    tile.powered = false;
  });
  var queue = findSources(nextBoard);
  for (var i = 0; i < queue.length; i += 1) nextBoard[queue[i].y][queue[i].x].powered = true;
  var cursor = 0;
  while (cursor < queue.length) {
    var point = queue[cursor];
    cursor += 1;
    var tile = nextBoard[point.y][point.x];
    for (var dir = 0; dir < DIRS.length; dir += 1) {
      if (!hasPort(tile, dir)) continue;
      var nx = point.x + DIRS[dir].x;
      var ny = point.y + DIRS[dir].y;
      if (nx < 0 || nx >= SIZE || ny < 0 || ny >= SIZE) continue;
      var neighbor = nextBoard[ny][nx];
      if (!hasPort(neighbor, DIRS[dir].opposite) || neighbor.powered) continue;
      neighbor.powered = true;
      queue.push({ x: nx, y: ny });
    }
  }

  var sinks = 0;
  var poweredSinks = 0;
  eachTile(nextBoard, function (tile) {
    if (tile.type === "sink") {
      sinks += 1;
      if (tile.powered) poweredSinks += 1;
    }
  });
  return {
    board: nextBoard,
    poweredCount: queue.length,
    sinks: sinks,
    poweredSinks: poweredSinks,
    solved: sinks > 0 && sinks === poweredSinks
  };
}

function scrambleBoard(targetBoard, levelIndex) {
  var board = clone(targetBoard);
  eachTile(board, function (tile, x, y) {
    tile.powered = false;
    if (tile.locked || tile.type === "empty" || tile.type === "block") return;
    var delta = ((x * 2 + y + levelIndex) % 3) + 1;
    tile.rotation = normalizeRotation(tile.targetRotation + delta);
  });
  return evaluateBoard(board).board;
}

function bestTemplate() {
  var best = {};
  for (var i = 0; i < LEVELS.length; i += 1) best[LEVELS[i].id] = 0;
  return best;
}

function sanitizeBest(input) {
  var best = bestTemplate();
  input = input || {};
  for (var i = 0; i < LEVELS.length; i += 1) {
    best[LEVELS[i].id] = Math.max(0, Math.floor(number(input[LEVELS[i].id], 0)));
  }
  return best;
}

function unlockedFromBest(best) {
  var unlocked = {};
  for (var i = 0; i < LEVELS.length; i += 1) {
    unlocked[LEVELS[i].id] = i === 0 || best[LEVELS[i - 1].id] > 0;
  }
  return unlocked;
}

function scoreFor(levelIndex, moves, poweredCount) {
  var par = LEVELS[levelIndex].par;
  var efficiency = Math.max(0, par - moves);
  return 600 + levelIndex * 240 + efficiency * 85 + poweredCount * 12;
}

function targetBoard(levelIndex) {
  levelIndex = clamp(Math.floor(number(levelIndex, 0)), 0, LEVELS.length - 1);
  return LEVELS[levelIndex].build();
}

function startLevel(levelIndex, best) {
  levelIndex = clamp(Math.floor(number(levelIndex, 0)), 0, LEVELS.length - 1);
  best = sanitizeBest(best);
  var unlocked = unlockedFromBest(best);
  if (!unlocked[LEVELS[levelIndex].id]) levelIndex = 0;
  var evaluation = evaluateBoard(scrambleBoard(targetBoard(levelIndex), levelIndex));
  return {
    levelIndex: levelIndex,
    phase: "playing",
    moves: 0,
    score: 0,
    best: best,
    unlocked: unlockedFromBest(best),
    board: evaluation.board,
    poweredCount: evaluation.poweredCount,
    sinks: evaluation.sinks,
    poweredSinks: evaluation.poweredSinks,
    message: "Route power to every receiver"
  };
}

function sanitizeTile(input, fallback) {
  fallback = fallback || makeTile("empty", 0, true);
  var type = input && typeof input.type === "string" && Object.prototype.hasOwnProperty.call(PORTS, input.type) || input && (input.type === "source" || input.type === "sink") ? input.type : fallback.type;
  return {
    type: type,
    rotation: normalizeRotation(input && input.rotation),
    targetRotation: normalizeRotation(input && input.targetRotation),
    locked: !!(input && input.locked),
    powered: !!(input && input.powered)
  };
}

function sanitizeBoard(input, levelIndex) {
  var fallback = scrambleBoard(targetBoard(levelIndex), levelIndex);
  if (!Array.isArray(input) || input.length !== SIZE) return fallback;
  var board = [];
  for (var y = 0; y < SIZE; y += 1) {
    if (!Array.isArray(input[y]) || input[y].length !== SIZE) return fallback;
    var row = [];
    for (var x = 0; x < SIZE; x += 1) row.push(sanitizeTile(input[y][x], fallback[y][x]));
    board.push(row);
  }
  return board;
}

function sanitizeState(input) {
  if (!input || typeof input !== "object") return startLevel(0);
  var best = sanitizeBest(input.best);
  var levelIndex = clamp(Math.floor(number(input.levelIndex, 0)), 0, LEVELS.length - 1);
  var board = sanitizeBoard(input.board, levelIndex);
  var evaluation = evaluateBoard(board);
  var state = {
    levelIndex: levelIndex,
    phase: input.phase === "solved" || input.phase === "playing" ? input.phase : "playing",
    moves: Math.max(0, Math.floor(number(input.moves, 0))),
    score: Math.max(0, Math.floor(number(input.score, 0))),
    best: best,
    unlocked: unlockedFromBest(best),
    board: evaluation.board,
    poweredCount: evaluation.poweredCount,
    sinks: evaluation.sinks,
    poweredSinks: evaluation.poweredSinks,
    message: typeof input.message === "string" ? input.message.slice(0, 40) : "Route power to every receiver"
  };
  if (evaluation.solved && state.phase !== "solved") return finishLevel(state, evaluation);
  return state;
}

function finishLevel(state, evaluation) {
  evaluation = evaluation || evaluateBoard(state.board);
  state.board = evaluation.board;
  state.poweredCount = evaluation.poweredCount;
  state.sinks = evaluation.sinks;
  state.poweredSinks = evaluation.poweredSinks;
  state.phase = "solved";
  state.score = scoreFor(state.levelIndex, state.moves, evaluation.poweredCount);
  var levelId = LEVELS[state.levelIndex].id;
  if (!state.best[levelId] || state.moves < state.best[levelId]) state.best[levelId] = state.moves;
  state.unlocked = unlockedFromBest(state.best);
  state.message = "Grid stabilized";
  return state;
}

function rotateTile(state, x, y) {
  state = sanitizeState(state);
  x = Math.floor(number(x, -1));
  y = Math.floor(number(y, -1));
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return state;
  var tile = state.board[y][x];
  if (tile.locked || tile.type === "empty" || tile.type === "block") return state;
  if (state.phase === "solved") return state;
  tile.rotation = normalizeRotation(tile.rotation + 1);
  state.moves += 1;
  var evaluation = evaluateBoard(state.board);
  state.board = evaluation.board;
  state.poweredCount = evaluation.poweredCount;
  state.sinks = evaluation.sinks;
  state.poweredSinks = evaluation.poweredSinks;
  state.message = evaluation.poweredSinks + "/" + evaluation.sinks + " receivers online";
  if (evaluation.solved) return finishLevel(state, evaluation);
  return state;
}

function resetLevel(state) {
  state = sanitizeState(state);
  return startLevel(state.levelIndex, state.best);
}

function selectLevel(state, direction) {
  state = sanitizeState(state);
  var next = (state.levelIndex + Math.floor(number(direction, 1)) + LEVELS.length) % LEVELS.length;
  if (!state.unlocked[LEVELS[next].id]) next = 0;
  return startLevel(next, state.best);
}

function nextLevel(state) {
  state = sanitizeState(state);
  if (state.phase !== "solved") return state;
  return selectLevel(state, 1);
}

function solutionRotations(levelIndex) {
  var target = targetBoard(levelIndex);
  var rotations = [];
  eachTile(target, function (tile, x, y) {
    rotations.push({ x: x, y: y, rotation: tile.targetRotation, type: tile.type });
  });
  return rotations;
}

function applySolution(state) {
  state = sanitizeState(state);
  var solution = solutionRotations(state.levelIndex);
  for (var i = 0; i < solution.length; i += 1) {
    var item = solution[i];
    state.board[item.y][item.x].rotation = item.rotation;
  }
  return finishLevel(state, evaluateBoard(state.board));
}

module.exports = {
  SIZE: SIZE,
  DIRS: DIRS,
  PORTS: PORTS,
  LEVELS: LEVELS,
  tilePorts: tilePorts,
  hasPort: hasPort,
  targetBoard: targetBoard,
  evaluateBoard: evaluateBoard,
  solutionRotations: solutionRotations,
  startLevel: startLevel,
  sanitizeState: sanitizeState,
  sanitizeBest: sanitizeBest,
  rotateTile: rotateTile,
  resetLevel: resetLevel,
  selectLevel: selectLevel,
  nextLevel: nextLevel,
  applySolution: applySolution,
  scoreFor: scoreFor,
  clone: clone
};
