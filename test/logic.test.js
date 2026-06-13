"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

assert.strictEqual(Logic.SIZE, 6, "board should be 6x6");
assert.strictEqual(Logic.LEVELS.length, 3, "game should ship with three boards");

assert.deepStrictEqual(Logic.tilePorts({ type: "line", rotation: 0 }), [0, 2]);
assert.deepStrictEqual(Logic.tilePorts({ type: "line", rotation: 1 }), [1, 3]);
assert.deepStrictEqual(Logic.tilePorts({ type: "bend", rotation: 3 }), [0, 3]);
assert.strictEqual(Logic.hasPort({ type: "source", rotation: 1 }, 1), true);

var target = Logic.targetBoard(0);
var solvedEval = Logic.evaluateBoard(target);
assert.strictEqual(solvedEval.solved, true, "target board should solve the level");
assert.strictEqual(solvedEval.poweredSinks, solvedEval.sinks);

var state = Logic.startLevel(0);
assert.strictEqual(state.phase, "playing");
assert.strictEqual(state.unlocked.arc, true);
assert.strictEqual(state.unlocked.relay, false);
assert.ok(state.sinks >= 1);
assert.notStrictEqual(Logic.evaluateBoard(state.board).solved, true, "scrambled board should start unsolved");

var movable = null;
for (var y = 0; y < Logic.SIZE; y += 1) {
  for (var x = 0; x < Logic.SIZE; x += 1) {
    var tile = state.board[y][x];
    if (!tile.locked && tile.type !== "empty") movable = { x: x, y: y, rotation: tile.rotation };
  }
}
assert.ok(movable, "level should include a rotatable tile");
state = Logic.rotateTile(state, movable.x, movable.y);
assert.strictEqual(state.moves, 1);
assert.strictEqual(state.board[movable.y][movable.x].rotation, (movable.rotation + 1) % 4);

state = Logic.applySolution(state);
assert.strictEqual(state.phase, "solved");
assert.ok(state.score > 0);
assert.strictEqual(state.best.arc, state.moves);
assert.strictEqual(state.unlocked.relay, true);

var next = Logic.nextLevel(state);
assert.strictEqual(next.levelIndex, 1);
assert.strictEqual(next.phase, "playing");

var sanitized = Logic.sanitizeState({
  levelIndex: 99,
  phase: "bad",
  moves: "12",
  score: "300",
  best: { arc: 6, relay: -1, fork: "22" },
  board: [[{ type: "line", rotation: 200 }]],
  message: "remote state"
});
assert.strictEqual(sanitized.levelIndex, 2);
assert.strictEqual(sanitized.phase, "playing");
assert.strictEqual(sanitized.moves, 12);
assert.deepStrictEqual(sanitized.best, { arc: 6, relay: 0, fork: 22 });

console.log("logic tests passed");
