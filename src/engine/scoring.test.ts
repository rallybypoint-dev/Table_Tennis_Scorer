import { describe, expect, it } from "vitest";
import {
  DEUCE_SERVICE_THRESHOLD,
  deriveMatchState,
  gameWinnerOf,
  serverAtPoint,
  serviceChangesBefore,
} from "./scoring";
import { createMatch, type Match, type MatchSettings } from "./types";

function singlesSettings(overrides: Partial<MatchSettings> = {}): MatchSettings {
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

function doublesSettings(overrides: Partial<MatchSettings> = {}): MatchSettings {
  return {
    mode: "doubles",
    players: [
      ["A1", "A2"],
      ["B1", "B2"],
    ],
    bestOf: 3,
    firstServer: 0,
    firstServerIndex: 0,
    firstReceiverIndex: 0,
    ...overrides,
  };
}

function makeMatch(settings: MatchSettings, log: Array<0 | 1>): Match {
  const m = createMatch(settings);
  m.log = log;
  return m;
}

/** A log of `n` points all won by `side`. */
function nPoints(n: number, side: 0 | 1): Array<0 | 1> {
  return Array.from({ length: n }, () => side);
}

describe("game scoring (win by 2, no cap)", () => {
  it("a game is not won at 10-10 or 10-9", () => {
    expect(gameWinnerOf([10, 9])).toBeUndefined();
    expect(gameWinnerOf([10, 10])).toBeUndefined();
    expect(gameWinnerOf([11, 10])).toBeUndefined();
  });

  it("a game is won 11-9 or 11-0", () => {
    expect(gameWinnerOf([11, 9])).toBe(0);
    expect(gameWinnerOf([0, 11])).toBe(1);
  });

  it("deuce extends indefinitely: 25-23 wins, 24-24 does not", () => {
    expect(gameWinnerOf([24, 24])).toBeUndefined();
    expect(gameWinnerOf([25, 23])).toBe(0);
    expect(gameWinnerOf([23, 25])).toBe(1);
  });
});

describe("service rotation", () => {
  it("changes service every 2 points", () => {
    expect(serverAtPoint(0, 0)).toBe(0);
    expect(serverAtPoint(0, 1)).toBe(0);
    expect(serverAtPoint(0, 2)).toBe(1);
    expect(serverAtPoint(0, 3)).toBe(1);
    expect(serverAtPoint(0, 4)).toBe(0);
  });

  it("changes service every point once 20 points have been played (10-10)", () => {
    for (let i = 0; i < DEUCE_SERVICE_THRESHOLD; i++) {
      expect(serviceChangesBefore(i)).toBe(Math.floor(i / 2));
    }
    // From point 20 onward, one change per point.
    expect(serviceChangesBefore(20)).toBe(10);
    expect(serviceChangesBefore(21)).toBe(11);
    expect(serviceChangesBefore(22)).toBe(12);

    expect(serverAtPoint(0, 19)).toBe(1); // 19 changes -> other side
    expect(serverAtPoint(0, 20)).toBe(0); // back
    expect(serverAtPoint(0, 21)).toBe(1); // every point now
    expect(serverAtPoint(0, 22)).toBe(0);
  });

  it("first server alternates each game in singles", () => {
    // Game 1 won 11-0 by side 0, then game 2 starts.
    const log = nPoints(11, 0);
    const match = makeMatch(singlesSettings({ bestOf: 3 }), log);
    const state = deriveMatchState(match);
    expect(state.currentGame.gameNumber).toBe(1);
    expect(state.server).toBe(1); // other side serves game 2
  });
});

describe("undo", () => {
  it("removes the last point within a game", () => {
    const match = makeMatch(singlesSettings(), [0, 0, 1]);
    const undone = deriveMatchState(
      (() => {
        const copy = createMatch(match.settings);
        copy.log = match.log.slice(0, -1);
        return copy;
      })(),
    );
    expect(undone.currentGame.points).toEqual([2, 0]);
  });

  it("removes a game-winning point and resumes the finished game", () => {
    const log = nPoints(11, 0); // 11-0 game 1
    const match = makeMatch(singlesSettings({ bestOf: 3 }), log);
    const state = deriveMatchState(match);
    expect(state.currentGame.gameNumber).toBe(1);

    // Undo one point: back into game 1 at 10-0.
    const copy = createMatch(match.settings);
    copy.log = log.slice(0, -1);
    const undone = deriveMatchState(copy);
    expect(undone.currentGame.gameNumber).toBe(0);
    expect(undone.currentGame.points).toEqual([10, 0]);
    expect(undone.gameScore).toEqual([0, 0]);
  });
});

describe("deciding game", () => {
  it("swaps ends when a side first reaches 5", () => {
    const settings = singlesSettings({ bestOf: 3 });
    // 1-1 in games, then deciding game 3.
    const game1 = nPoints(11, 0); // side 0 wins 11-0
    const game2 = nPoints(11, 1); // side 1 wins 11-0
    const log = [...game1, ...game2];
    const match = makeMatch(settings, log);
    const state = deriveMatchState(match);
    expect(state.currentGame.gameNumber).toBe(2);
    expect(state.endsSwapped).toBe(false);

    // Side 0 reaches 5 in the deciding game.
    const log5: Array<0 | 1> = [...log, 0, 0, 0, 0, 0];
    const state5 = deriveMatchState(makeMatch(settings, log5));
    expect(state5.endsSwapped).toBe(true);
  });

  it("does not swap ends below 5 points", () => {
    const settings = singlesSettings({ bestOf: 3 });
    const game1 = nPoints(11, 0);
    const game2 = nPoints(11, 1);
    const log: Array<0 | 1> = [...game1, ...game2, 0, 0, 0, 0]; // 4 points only
    const state = deriveMatchState(makeMatch(settings, log));
    expect(state.endsSwapped).toBe(false);
  });
});

describe("doubles rotation", () => {
  it("rotates server/receiver within a game: receiver becomes server", () => {
    // Game 1: A1 serves to B1. After one service change (2 points),
    // B1 serves to A1 (receiver becomes server; old server's partner receives).
    const settings = doublesSettings();
    // A1->B1 first two points: side B wins both so a change happens after 2 points.
    const log: Array<0 | 1> = [1, 1]; // two points played
    const state = deriveMatchState(makeMatch(settings, log));
    expect(state.server).toBe(1);
    expect(state.serverIndex).toBe(0); // B1 now serves
    expect(state.receiverIndex).toBe(1); // A2 receives (old server's partner)
  });

  it("carries over to game 2 for each possible server choice", () => {
    const settings = doublesSettings();
    const game1 = nPoints(11, 0); // side A wins game 1
    const log = [...game1, ...nPoints(11, 1)]; // side B wins game 2
    const match = makeMatch(settings, log);
    const state = deriveMatchState(match);
    expect(state.currentGame.gameNumber).toBe(2);
    // Side B served first in game 1, so side A (who received first) serves
    // game 2. A1 was the first receiver in game 1, so A1 serves first;
    // B1 (game 1's first server) receives first.
    expect(state.server).toBe(0);
    expect(state.serverIndex).toBe(0);
    expect(state.receiverIndex).toBe(0);
  });

  it("honours a stored server choice for game 2", () => {
    const settings = doublesSettings();
    const match = makeMatch(settings, nPoints(11, 0));
    match.doublesChoices = { 1: { serverIndex: 1, receiverIndex: 1 } };
    const state = deriveMatchState(match);
    expect(state.server).toBe(1);
    expect(state.serverIndex).toBe(1);
    expect(state.receiverIndex).toBe(1);
  });

  it.each([
    { serverIndex: 0 as const, receiverIndex: 0 as const },
    { serverIndex: 0 as const, receiverIndex: 1 as const },
    { serverIndex: 1 as const, receiverIndex: 0 as const },
    { serverIndex: 1 as const, receiverIndex: 1 as const },
  ])(
    "applies stored choice server $serverIndex / receiver $receiverIndex in game 2",
    (choice) => {
      const settings = doublesSettings();
      const match = makeMatch(settings, nPoints(11, 0));
      match.doublesChoices = { 1: choice };
      const state = deriveMatchState(match);
      expect(state.server).toBe(1); // receiving pair of game 1 serves game 2
      expect(state.serverIndex).toBe(choice.serverIndex);
      expect(state.receiverIndex).toBe(choice.receiverIndex);
    },
  );

  it("switches the receiver in the deciding game at 5 points (doubles)", () => {
    const settings = doublesSettings({ bestOf: 3 });
    const game1 = nPoints(11, 0);
    const game2 = nPoints(11, 1);
    const log = [...game1, ...game2];
    const match = makeMatch(settings, [...log, 0, 0, 0, 0, 0]);
    const state = deriveMatchState(match);
    expect(state.endsSwapped).toBe(true);
    // After 5 points: 2 service changes -> A2 serves to B2. The swap switches
    // the receiver, so the next point is received by B1 (index 0).
    expect(state.serverIndex).toBe(1);
    expect(state.receiverIndex).toBe(0);
  });
});
