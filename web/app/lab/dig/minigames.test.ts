import { describe, expect, it } from "vitest";
import {
  BRUSH_N, brushSquare, brushStroke, brushTile, chip, chipSpeed, cutAt, cutsFor, GOLD, near, onBeat, piecesLeft,
  spade, splitStage, sweepGrid, uncovered,
} from "./minigames";

describe("pitch 1: brush for the less rare, cuts for the rarer", () => {
  it("routes by rarity", () => {
    expect(splitStage("purse")).toBe("card");
    expect(splitStage("common")).toBe("brush");
    expect(splitStage("uncommon")).toBe("brush");
    expect(splitStage("rare")).toBe("cuts");
    expect(splitStage("legendary")).toBe("cuts");
  });
  it("brushing uncovers the find, and only crossing it too fast once it shows chips", () => {
    const b = brushSquare("common", 2), c = BRUSH_N / 2;
    expect(uncovered(b)).toBe(0);
    for (let pass = 0; pass < 8; pass++) for (let y = c - 5; y <= c + 5; y += 2) expect(brushStroke(b, 4, y, BRUSH_N - 4, y, 20, 0, pass)).toBe(false);
    expect(uncovered(b)).toBeGreaterThan(0.85);
    expect(brushStroke(b, 4, c, BRUSH_N - 4, c, chipSpeed(0) + 10, 0, 20)).toBe(true);
    expect(brushStroke(b, 4, c, BRUSH_N - 4, c, chipSpeed(0) + 10, 0, 20.3)).toBe(false);
  });
  it("a fast stroke over soil that still covers the find doesn't chip", () => {
    expect(brushStroke(brushSquare("uncommon", 0), 2, 12, 22, 12, 200, 0, 0)).toBe(false);
  });
  it("cuts: gold is clean, under it shallow, the top too deep; the band and the cuts scale with the shovel", () => {
    expect(cutAt(0.95, 0)).toBe("clean");
    expect(cutAt(0.85, 0)).toBe("shallow");
    expect(cutAt(0.85, 4)).toBe("clean");
    expect(cutAt(1, 4)).toBe("deep");
    expect(GOLD[4]).toBeGreaterThan(GOLD[0]);
    expect(cutsFor("rare", 0)).toBe(2);
    expect(cutsFor("legendary", 0)).toBe(3);
    expect(cutsFor("legendary", 3)).toBe(2);
    expect(onBeat(20, 20, 0)).toBe(true);
    expect(onBeat(30, 20, 0)).toBe(false);
  });
  it("a chip loses one step and never breaks the find", () => {
    expect(chip("pristine")).toBe("fine");
    expect(chip(chip(chip("pristine")))).toBe("chipped");
  });
});

describe("pitch 2: the sweeper", () => {
  it("never puts a piece round the first spade, which opens ground", () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = sweepGrid("legendary", 0, 24, seed);
      expect(s.piece.reduce((a, b) => a + b, 0)).toBe(6);
      expect(near(s, 24)).toBe(0);
      expect(spade(s, 24)).toBe("open");
      expect(s.open.filter((o) => o).length).toBeGreaterThan(1);
    }
  });
  it("spading a piece chips it, brushing one lifts it whole, and it's done when every piece is up", () => {
    const s = sweepGrid("common", 0, 0, 7), pieces = Array.from(s.piece.keys()).filter((i) => s.piece[i]);
    expect(piecesLeft(s)).toBe(2);
    expect(spade(s, pieces[0])).toBe("chip");
    brushTile(s, pieces[1]);
    expect(piecesLeft(s)).toBe(0);
  });
  it("the epic and legendary shovels glint pieces at the start", () => {
    expect(sweepGrid("rare", 2, 0, 1).glint).toHaveLength(0);
    expect(sweepGrid("rare", 3, 0, 1).glint).toHaveLength(1);
    expect(sweepGrid("rare", 4, 0, 1).glint).toHaveLength(2);
  });
});
