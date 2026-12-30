import { describe, expect, it } from "vitest";
import { clearMatch, pointEvents, undoLastPoint, addPoint } from "./scoring";
import { createMatch, type Match, type MatchSettings } from "./types";

function settings(overrides: Partial<MatchSettings> = {}): MatchSettings {
  return {
    mode: "singles",
    players: [
      ["Player A", "Partner A"],
      ["Player B", "Partner B"],
    ],
    bestOf: 5,
    firstServer: 0,
    ...overrides,
  };
}

function makeMatch(s: MatchSettings, log: Array<0 | 1> = []): Match {
  const m = createMatch(s);
  m.log = log;
  return m;
}

describe("clearMatch", () => {
  it("removes points and doubles choices but keeps settings", () => {
    const m = makeMatch(settings({ mode: "doubles" }), [0, 1, 0]);
    m.doublesChoices = { 1: { serverIndex: 1, receiverIndex: 0 } };
    const cleared = clearMatch(m);
    expect(cleared.log).toEqual([]);
    expect(cleared.doublesChoices).toEqual({});
    expect(cleared.settings).toEqual(m.settings);
    expect(cleared.id).toBe(m.id);
  });
});

describe("pointEvents", () => {
  it("is empty before any point", () => {
    expect(pointEvents(makeMatch(settings()))).toEqual([]);
  });

  it("reports a change of server after two points", () => {
    const m = makeMatch(settings(), [0, 0]);
    expect(pointEvents(m)).toEqual(["Change of server"]);
  });

  it("reports game won, change of ends, and deciding game", () => {
    // Best of 3: side 0 wins game 1, side 1 wins game 2 -> game 3 is deciding.
    const m = makeMatch(
      settings({ bestOf: 3 }),
      [
        ...Array.from({ length: 11 }, () => 0 as const),
        ...Array.from({ length: 11 }, () => 1 as const),
      ],
    );
    const events = pointEvents(m);
    expect(events).toContain("Game to Player B");
    expect(events).toContain("Change ends");
    expect(events).toContain("Deciding game");
  });

  it("reports the match winner", () => {
    const m = makeMatch(
      settings({ bestOf: 3 }),
      [...Array.from({ length: 11 }, () => 0 as const), ...Array.from({ length: 11 }, () => 0 as const)],
    );
    expect(pointEvents(m)).toEqual([
      "Game to Player A",
      `${"Player A"} wins`,
    ]);
  });

  it("reports forfeit winner", () => {
    const m = makeMatch(settings(), [0]);
    m.settings.forfeitSide = 1;
    expect(pointEvents(m)).toEqual(["Player A wins"]);
  });
});

describe("undo across game boundary", () => {
  it("returns to the previous game after undoing a game-winning point", () => {
    let m = makeMatch(settings({ bestOf: 3 }));
    for (let i = 0; i < 11; i++) m = addPoint(m, 0);
    for (let i = 0; i < 3; i++) m = addPoint(m, 1);
    m = undoLastPoint(m);
    const events = pointEvents(m);
    expect(events).not.toContain("Game to Player A");
  });
});
