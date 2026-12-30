import type { Match, MatchSettings, Side } from "../engine/types";

/** Display name for a side's tile: player name (singles) or pair joined (doubles). */
export function sideName(settings: MatchSettings, side: Side): string {
  if (settings.mode === "singles") {
    return settings.players[side][0];
  }
  return settings.players[side].join(" / ");
}

/** A player's individual name for server/receiver labels. */
export function playerName(
  settings: MatchSettings,
  side: Side,
  index: 0 | 1,
): string {
  return settings.players[side][index];
}

/** Short label for lists: first player, or "P A / P B" pair. */
export function matchTitle(settings: MatchSettings): string {
  return `${sideName(settings, 0)} v ${sideName(settings, 1)}`;
}

export interface GameRow {
  gameNumber: number;
  points: [number, number];
  winner?: Side;
}

/** Finished game scores for the status area, e.g. "11-7, 9-11, 6-3". */
export function finishedGameScores(state: {
  games: GameRow[];
}): string {
  return state.games
    .filter((g) => g.winner !== undefined)
    .map((g) => `${g.points[0]}-${g.points[1]}`)
    .join(", ");
}

/** True once the first point has been played (locks setup). */
export function isStarted(match: Match): boolean {
  return match.log.length > 0 || match.settings.forfeitSide != null;
}
