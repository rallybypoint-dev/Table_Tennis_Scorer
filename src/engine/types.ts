/**
 * Core data model for a table tennis match.
 *
 * Everything stored here is *input*; score, server, ends, and winner are
 * always derived from the point log by the scoring engine, never stored.
 */

export type Side = 0 | 1; // 0 = side A (e.g. home/left), 1 = side B

export type MatchMode = "singles" | "doubles";

export type BestOf = 3 | 5 | 7;

export interface MatchSettings {
  mode: MatchMode;
  /** [side A, side B] names for singles; pair names for doubles. */
  names: [string, string];
  /** Doubles only: individual player names, 2 per side. */
  players?: [
    [string, string],
    [string, string],
  ];
  bestOf: BestOf;
  /** Which side serves first in game 1. */
  firstServer: Side;
  /** Doubles only: index (0 or 1) of the player on the first-serving side who serves first in game 1. */
  firstServerIndex?: 0 | 1;
  /** Doubles only: index (0 or 1) of the player on the receiving side who receives first in game 1. */
  firstReceiverIndex?: 0 | 1;
  /** If set, this side forfeited; the other side wins the match. */
  forfeitSide?: Side | null;
}

/** One entry per point played, in order. The value is which side won the point. */
export type PointLog = Side[];

/**
 * Doubles serving choice per game (game number starting at 0).
 * Records the first server index and first receiver index chosen for that game.
 * Only games from 1 onwards need an entry (game 0 uses settings).
 */
export interface DoublesGameChoice {
  /** Index (0/1) of the player on the serving side who serves first this game. */
  serverIndex: 0 | 1;
  /** Index (0/1) of the player on the receiving side who receives first this game. */
  receiverIndex: 0 | 1;
}

export interface Match {
  id: string;
  createdAt: number;
  settings: MatchSettings;
  log: PointLog;
  /** Keyed by game number (0-based). Only present for doubles. */
  doublesChoices: Record<number, DoublesGameChoice>;
}

export function gamesToWinMatch(bestOf: BestOf): number {
  return Math.floor(bestOf / 2) + 1;
}

export function createMatch(settings: MatchSettings): Match {
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    settings,
    log: [],
    doublesChoices: {},
  };
}
