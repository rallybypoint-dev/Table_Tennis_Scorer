import type {
  BestOf,
  DoublesGameChoice,
  Match,
  MatchSettings,
  Side,
} from "./types";
import { gamesToWinMatch } from "./types";
import { sideName } from "../lib/display";

/** Points needed to win a game (11, win by 2, no cap). */
export const POINTS_PER_GAME = 11;

/** Once this many total points are played in a game, service changes every point. */
export const DEUCE_SERVICE_THRESHOLD = 20;

export interface GameState {
  gameNumber: number;
  points: [number, number];
  /** Set when the game has been won. */
  winner?: Side;
}

export interface MatchState {
  /** One entry per game started (finished games include a winner). */
  games: GameState[];
  /** Games won per side. */
  gameScore: [number, number];
  currentGame: GameState;
  /** Side that serves the next point of the current game. */
  server: Side;
  /** Doubles only: player index (0/1) on the serving side who serves next. */
  serverIndex?: 0 | 1;
  /** Doubles only: player index (0/1) on the receiving side who receives next. */
  receiverIndex?: 0 | 1;
  /** True when ends have swapped due to the deciding-game 5-point rule. */
  endsSwapped: boolean;
  /** Completed games so far; ends change after each, so tiles flip per swap. */
  gamesCompleted: number;
  /** Set once the match has a winner. */
  matchWinner?: Side;
  /** True when the match was decided by forfeit rather than points. */
  byForfeit: boolean;
}

export function gamesNeeded(bestOf: BestOf): number {
  return gamesToWinMatch(bestOf);
}

export function isDecidingGame(gameNumber: number, bestOf: BestOf): boolean {
  return gameNumber === bestOf - 1;
}

function hasSideReachedWinByTwo(a: number, b: number): boolean {
  return (a >= POINTS_PER_GAME || b >= POINTS_PER_GAME) && Math.abs(a - b) >= 2;
}

export function gameWinnerOf(points: [number, number]): Side | undefined {
  if (hasSideReachedWinByTwo(points[0], points[1])) {
    return points[0] > points[1] ? 0 : 1;
  }
  return undefined;
}

/**
 * How many completed service changes happened before the given point index
 * (0-based) of a game. Every 2 points until 20 points played, then every point.
 */
export function serviceChangesBefore(pointIndex: number): number {
  if (pointIndex <= DEUCE_SERVICE_THRESHOLD) {
    return Math.floor(pointIndex / 2);
  }
  return DEUCE_SERVICE_THRESHOLD / 2 + (pointIndex - DEUCE_SERVICE_THRESHOLD);
}

/** Which side serves the point at the given 0-based index, given the first server. */
export function serverAtPoint(firstServer: Side, pointIndex: number): Side {
  const changes = serviceChangesBefore(pointIndex);
  return changes % 2 === 0 ? firstServer : ((1 - firstServer) as Side);
}

/** First server of a game: alternates each game from the match's first server. */
export function firstServerSide(settings: MatchSettings, gameNumber: number): Side {
  return gameNumber % 2 === 0
    ? settings.firstServer
    : ((1 - settings.firstServer) as Side);
}

/**
 * ITTF 2.13: in doubles, from game 2 the pair that received first now serves.
 * The first receiver of the new game is whoever served to that player in the
 * preceding game. The choice may be overridden per game (stored on the match);
 * the default follows the previous game's rotation.
 */
export function defaultDoublesChoice(
  settings: MatchSettings,
  match: Pick<Match, "doublesChoices">,
  gameNumber: number,
): DoublesGameChoice {
  if (gameNumber === 0) {
    return {
      serverIndex: settings.firstServerIndex ?? 0,
      receiverIndex: settings.firstReceiverIndex ?? 0,
    };
  }
  const stored = match.doublesChoices[gameNumber];
  if (stored) return stored;

  // The pair that received first last game now serves first: their receiver
  // becomes the new first server. The new first receiver is whoever served to
  // that player in the preceding game — the previous game's first server.
  const prev = defaultDoublesChoice(settings, match, gameNumber - 1);
  return { serverIndex: prev.receiverIndex, receiverIndex: prev.serverIndex };
}

function emptyGameState(gameNumber: number): GameState {
  return { gameNumber, points: [0, 0] };
}

/**
 * Derive the full match state from the point log.
 * This is the single source of truth: score, server, ends and winner are
 * never stored — they are always recomputed here.
 */
export function deriveMatchState(match: Match): MatchState {
  const { settings, log } = match;
  const bestOf = settings.bestOf;
  const needed = gamesNeeded(bestOf);

  const state: MatchState = {
    games: [],
    gameScore: [0, 0],
    currentGame: emptyGameState(0),
    server: settings.firstServer,
    endsSwapped: false,
    gamesCompleted: 0,
    byForfeit: false,
  };

  if (settings.forfeitSide != null) {
    const winner = (1 - settings.forfeitSide) as Side;
    state.matchWinner = winner;
    state.gameScore = winner === 0 ? [needed, 0] : [0, needed];
    state.byForfeit = true;
    return state;
  }

  let gameNumber = 0;
  let points: [number, number] = [0, 0];
  let serverSide = firstServerSide(settings, 0);
  let serverIndex: 0 | 1 = settings.firstServerIndex ?? 0;
  let receiverIndex: 0 | 1 = settings.firstReceiverIndex ?? 0;
  let gamesWon: [number, number] = [0, 0];

  for (const pointWinner of log) {
    points[pointWinner]++;

    if (hasSideReachedWinByTwo(points[0], points[1])) {
      const gameWinner = (points[0] > points[1] ? 0 : 1) as Side;
      state.games.push({ gameNumber, points: [...points] as [number, number], winner: gameWinner });
      gamesWon[gameWinner]++;
      gameNumber++;
      points = [0, 0];
      serverSide = firstServerSide(settings, gameNumber);
      if (settings.mode === "doubles") {
        const choice = defaultDoublesChoice(settings, match, gameNumber);
        serverIndex = choice.serverIndex;
        receiverIndex = choice.receiverIndex;
      }

      if (gamesWon[gameWinner] >= needed || gameNumber >= bestOf) {
        state.games.push(emptyGameState(gameNumber));
        state.gameScore = gamesWon;
        state.gamesCompleted = gamesWon[0] + gamesWon[1];
        state.currentGame = state.games[state.games.length - 1];
        state.server = serverSide;
        if (settings.mode === "doubles") {
          state.serverIndex = serverIndex;
          state.receiverIndex = receiverIndex;
        }
        state.matchWinner = gameWinner;
        return state;
      }
    }
  }

  state.games.push({ gameNumber, points: [...points] as [number, number] });
  state.gameScore = gamesWon;
  state.gamesCompleted = gamesWon[0] + gamesWon[1];
  state.currentGame = state.games[state.games.length - 1];

  // Server for the next point of the current game.
  const totalInGame = points[0] + points[1];
  const changes = serviceChangesBefore(totalInGame);
  if (settings.mode === "doubles") {
    let side = serverSide;
    let sIdx = serverIndex;
    let rIdx = receiverIndex;
    for (let c = 0; c < changes; c++) {
      // Receiver becomes server; old server's partner becomes receiver.
      const newServer = rIdx;
      rIdx = (1 - sIdx) as 0 | 1;
      sIdx = newServer;
      side = (1 - side) as Side;
    }
    state.server = side;
    state.serverIndex = sIdx;
    state.receiverIndex = rIdx;
  } else {
    state.server = changes % 2 === 0 ? serverSide : ((1 - serverSide) as Side);
  }

  // Deciding game: change ends when a side first reaches 5; in doubles the
  // receiver also switches at that point.
  if (isDecidingGame(gameNumber, bestOf) && Math.max(points[0], points[1]) >= 5) {
    state.endsSwapped = true;
    if (settings.mode === "doubles" && state.receiverIndex !== undefined) {
      state.receiverIndex = (1 - state.receiverIndex) as 0 | 1;
    }
  }

  return state;
}

export function totalPointsPlayed(log: Side[]): number {
  return log.length;
}

/** Remove the last point from the log (undo), across game boundaries. */
export function undoLastPoint(match: Match): Match {
  return { ...match, log: match.log.slice(0, -1) };
}

/** Record that a side won a point. */
export function addPoint(match: Match, winner: Side): Match {
  return { ...match, log: [...match.log, winner] };
}

/** Clear scores and per-game server choices; keeps names and settings. */
export function clearMatch(match: Match): Match {
  return { ...match, log: [], doublesChoices: {} };
}

/**
 * Notices raised by the most recent point: change of server, change of ends,
 * game won, deciding game, match won. Empty when nothing notable happened.
 */
export function pointEvents(match: Match): string[] {
  const { settings } = match;
  if (settings.forfeitSide != null) {
    return [`${sideName(settings, (1 - settings.forfeitSide) as Side)} wins`];
  }
  if (match.log.length === 0) return [];

  const prev = deriveMatchState({ ...match, log: match.log.slice(0, -1) });
  const curr = deriveMatchState(match);
  const lastWinner = match.log[match.log.length - 1];
  const gameJustWon =
    curr.gameScore[0] + curr.gameScore[1] > prev.gameScore[0] + prev.gameScore[1];

  if (gameJustWon) {
    const events = [`Game to ${sideName(settings, lastWinner)}`];
    if (curr.matchWinner !== undefined) {
      events.push(`${sideName(settings, curr.matchWinner)} wins`);
      return events;
    }
    events.push("Change ends");
    if (isDecidingGame(curr.currentGame.gameNumber, settings.bestOf)) {
      events.push("Deciding game");
    }
    return events;
  }

  if (curr.server !== prev.server) return ["Change of server"];
  if (curr.endsSwapped && !prev.endsSwapped) return ["Change ends"];
  return [];
}
