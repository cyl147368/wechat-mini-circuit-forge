"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

function solveByRotation(levelIndex, best) {
  var state = Logic.startLevel(levelIndex, best);
  var solution = Logic.solutionRotations(levelIndex);
  solution.forEach(function (item) {
    var tile = state.board[item.y][item.x];
    if (tile.locked || tile.type === "empty") return;
    var guard = 0;
    while (tile.rotation !== item.rotation && guard < 4) {
      state = Logic.rotateTile(state, item.x, item.y);
      tile = state.board[item.y][item.x];
      guard += 1;
    }
  });
  assert.strictEqual(state.phase, "solved", "level " + levelIndex + " should solve by target rotations");
  assert.ok(state.moves > 0);
  assert.ok(state.score > 0);
  return state;
}

var first = solveByRotation(0);
assert.strictEqual(first.unlocked.relay, true);

var second = solveByRotation(1, first.best);
assert.strictEqual(second.unlocked.fork, true);

var third = solveByRotation(2, second.best);
assert.strictEqual(third.phase, "solved");
assert.ok(third.best.fork > 0);

var reset = Logic.resetLevel(third);
assert.strictEqual(reset.levelIndex, 2);
assert.strictEqual(reset.phase, "playing");
assert.strictEqual(reset.best.fork, third.best.fork);

var locked = Logic.startLevel(2);
assert.strictEqual(locked.levelIndex, 0, "locked levels should fall back to the first board");

console.log("simulation tests passed");
