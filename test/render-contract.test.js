"use strict";

var assert = require("assert");
var Logic = require("../js/logic");
var Game = require("../game.js");

var fillCalls = [];
var textCalls = [];
var strokeCalls = 0;
var arcCalls = 0;

function noop() {}

function makeContext() {
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    textAlign: "left",
    textBaseline: "middle",
    font: "",
    createLinearGradient: function () {
      return { addColorStop: noop };
    },
    measureText: function (value) {
      return { width: String(value).length * 8 };
    },
    fillRect: function (x, y, w, h) {
      fillCalls.push({ type: "rect", color: this.fillStyle, x: x, y: y, w: w, h: h });
    },
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    closePath: noop,
    rect: noop,
    arc: function () {
      arcCalls += 1;
    },
    fill: function () {
      fillCalls.push({ type: "path", color: this.fillStyle });
    },
    stroke: function () {
      strokeCalls += 1;
    },
    fillText: function (value, x, y) {
      textCalls.push({ value: String(value), color: this.fillStyle, x: x, y: y });
    },
    setTransform: noop,
    scale: noop
  };
}

function hasText(value) {
  return textCalls.some(function (call) {
    return call.value === value;
  });
}

function hasTextPrefix(prefix) {
  return textCalls.some(function (call) {
    return call.value.indexOf(prefix) === 0;
  });
}

function hasColor(color) {
  return fillCalls.some(function (call) {
    return call.color === color;
  });
}

var layout = Game.computeLayout(390, 720);
assert.strictEqual(Game.buttonFromPoint(layout, layout.buttons[0].x + 3, layout.buttons[0].y + 3), "reset");
assert.ok(Game.cellFromPoint(layout, layout.boardX + layout.cell * 2.5, layout.boardY + layout.cell * 1.5));
assert.strictEqual(Game.cellFromPoint(layout, 2, 2), null);

var state = Logic.startLevel(0);
Game.render(makeContext(), state, layout);
assert.ok(fillCalls.length > 20, "render should draw filled shapes");
assert.ok(strokeCalls > 20, "render should draw board strokes and circuits");
assert.ok(arcCalls > 0, "render should draw source nodes");
assert.ok(textCalls.length >= 6, "render should draw HUD and controls");
assert.ok(hasText("Circuit Forge"));
assert.ok(hasText("Reset"));
assert.ok(hasText("Level"));
assert.ok(hasText("Lock"));
assert.ok(hasTextPrefix("Moves "));
assert.ok(hasColor("#E2E8F0"), "controls should use a light command style");

fillCalls = [];
textCalls = [];
strokeCalls = 0;
arcCalls = 0;
state = Logic.applySolution(state);
Game.render(makeContext(), state, layout);
assert.ok(hasText("Grid Online"));
assert.ok(hasText("Next"));
assert.ok(hasColor("#FACC15"), "solved state should highlight powered circuits and next button");

console.log("render contract tests passed");
