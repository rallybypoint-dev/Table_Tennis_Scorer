import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addPoint,
  clearMatch,
  deriveMatchState,
  isDecidingGame,
  pointEvents,
  undoLastPoint,
} from "../engine/scoring";
import { gamesToWinMatch } from "../engine/types";
import type { Match, Side } from "../engine/types";
import { getMatch, deleteMatch } from "../repo/matches";
import { useLiveMatch } from "../hooks/useLiveMatch";
import { finishedGameScores, sideName, playerName } from "../lib/display";
import ConfirmDialog, { ChoiceDialog } from "../components/Dialogs";
import Setup from "./Setup";

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore — vibration unsupported
    }
  }
}

type View = "score" | "setup" | "display";

export default function LiveMatch() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [match, setMatch] = useState<Match | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!id) {
      setMissing(true);
      return;
    }
    let alive = true;
    void getMatch(id).then((m) => {
      if (!alive) return;
      if (m) setMatch(m);
      else setMissing(true);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (missing) {
    return (
      <main className="flex min-h-full flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-slate-500">Match not found.</p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-blue-600 underline"
        >
          Back to matches
        </button>
      </main>
    );
  }
  if (!match) {
    return (
      <main className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Loading…
      </main>
    );
  }

  return <MatchScreen key={match.id} initialMatch={match} />;
}

function MatchScreen({ initialMatch }: { initialMatch: Match }) {
  const navigate = useNavigate();
  const { match, state, update, saveError } = useLiveMatch(initialMatch);
  const [view, setView] = useState<View>("score");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [choiceGame, setChoiceGame] = useState<number | null>(null);
  const askedRef = useRef<Set<number>>(new Set());

  const settings = match.settings;
  const finished = state.matchWinner !== undefined;

  const point = (side: Side) => {
    if (finished) return;
    // Doubles: ask who serves first at 0-0 of game 2 onwards.
    if (
      settings.mode === "doubles" &&
      !match.doublesChoices[state.currentGame.gameNumber] &&
      state.currentGame.gameNumber > 0
    ) {
      askedRef.current.add(state.currentGame.gameNumber);
      setChoiceGame(state.currentGame.gameNumber);
    }
    update(addPoint(match, side));
    vibrate(30);
    if (side === state.matchWinner) vibrate([80, 60, 160]);
    else if (
      state.currentGame.points[side] + 1 >= 11 &&
      state.currentGame.points[side] + 1 - state.currentGame.points[1 - side] >= 2
    ) {
      vibrate([80, 60, 160]); // game won
    }
  };

  const undo = () => {
    if (match.log.length === 0) return;
    update(undoLastPoint(match));
    vibrate(15);
  };

  const doClear = () => {
    update(clearMatch(match));
    askedRef.current = new Set();
  };

  const events = pointEvents(match);
  const needed = gamesToWinMatch(settings.bestOf);
  const tilesSwapped = state.gamesCompleted % 2 === 1;

  if (view === "setup") {
    return (
      <Setup
        existing={match}
      />
    );
  }

  if (view === "display") {
    return (
      <DisplayMode
        match={match}
        onExit={() => setView("score")}
        onUndo={undo}
      />
    );
  }

  return (
    <main className="flex min-h-full flex-col px-3 pb-6 pt-4">
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={() => navigate("/")} className="text-blue-600 underline">
          Matches
        </button>
        <span className="text-slate-500 dark:text-slate-400">
          Best of {settings.bestOf} · first to {needed} games
        </span>
      </div>

      {saveError && (
        <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          {saveError}
        </p>
      )}

      <ScoreTiles match={match} swapped={tilesSwapped} compact={false} />

      <section className="mt-4 min-h-20 text-center text-sm">
        {finished ? (
          <p className="text-base font-semibold text-blue-600 dark:text-blue-400">
            {sideName(settings, state.matchWinner!)} win the match
          </p>
        ) : events.length > 0 ? (
          events.map((e) => (
            <p key={e} className="font-medium text-blue-600 dark:text-blue-400">
              {e}
            </p>
          ))
        ) : (
          <p className="text-slate-500 dark:text-slate-400">
            {servingToLabel(match, state)}
          </p>
        )}
        {state.byForfeit && (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            Forfeit — match awarded.
          </p>
        )}
        {isDecidingGame(state.currentGame.gameNumber, settings.bestOf) && !finished && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Deciding game</p>
        )}
        <p className="mt-1 text-xs text-slate-400">{finishedGameScores(state)}</p>
      </section>

      {!finished && (
        <section className="mt-2 grid grid-cols-2 gap-3">
          {([0, 1] as Side[]).map((side) => {
            const tileSide = (tilesSwapped ? 1 - side : side) as Side;
            return (
              <button
                key={side}
                type="button"
                onClick={() => point(tileSide)}
                className="rounded-2xl bg-slate-900 py-10 text-base font-semibold text-white active:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:active:bg-slate-300"
              >
                +1 {sideName(settings, tileSide)}
              </button>
            );
          })}
        </section>
      )}

      <section className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={undo}
          disabled={match.log.length === 0}
          className="rounded-xl border border-slate-300 py-3 text-sm font-medium disabled:opacity-40 dark:border-slate-600"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={() => setView("setup")}
          className="rounded-xl border border-slate-300 py-3 text-sm font-medium dark:border-slate-600"
        >
          Setup
        </button>
        <button
          type="button"
          onClick={() => setView("display")}
          className="rounded-xl border border-slate-300 py-3 text-sm font-medium dark:border-slate-600"
        >
          Display
        </button>
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          disabled={match.log.length === 0 && Object.keys(match.doublesChoices).length === 0}
          className="rounded-xl border border-slate-300 py-3 text-sm font-medium disabled:opacity-40 dark:border-slate-600"
        >
          Clear
        </button>
      </section>

      <button
        type="button"
        onClick={() => setConfirmDelete(true)}
        className="mt-4 self-center text-xs text-slate-500 underline"
      >
        Delete this match
      </button>

      <ConfirmDialog
        open={confirmClear}
        title="Clear match?"
        body="Scores and server choices are removed. Names and settings are kept."
        confirmLabel="Clear"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          doClear();
          setConfirmClear(false);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete match?"
        body="This match will be removed permanently."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          void deleteMatch(match.id).then(() => navigate("/"));
        }}
      />

      {confirmForfeit && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/50"
          onClick={() => setConfirmForfeit(false)}
        >
          <div
            className="mx-auto mb-8 flex w-full max-w-xs flex-col gap-2 rounded-2xl bg-white p-4 shadow-xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-medium">Which side forfeits?</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              The other side wins the match. This cannot be undone.
            </p>
            {([0, 1] as Side[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setConfirmForfeit(false);
                  update({ ...match, settings: { ...settings, forfeitSide: s } });
                }}
                className="rounded-xl bg-slate-100 py-3 text-sm dark:bg-slate-800"
              >
                {sideName(settings, s)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setConfirmForfeit(false)}
              className="rounded-xl border border-slate-300 py-2 text-sm dark:border-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {settings.mode === "doubles" && choiceGame !== null && !finished && (
        <ChoiceDialog
          open
          title={`Who serves first in game ${choiceGame + 1}?`}
          body="The pair that received first last game now serves. Pick the first server."
          choices={[0, 1].map((i) => ({
            value: String(i),
            label: playerName(settings, state.server, i as 0 | 1),
          }))}
          onPick={(v) => {
            const serverIndex = Number(v) as 0 | 1;
            // First receiver: whoever served to that player in the preceding game.
            const receiverIndex = defaultReceiverFor(match, choiceGame, serverIndex);
            update({
              ...match,
              doublesChoices: {
                ...match.doublesChoices,
                [choiceGame]: { serverIndex, receiverIndex },
              },
            });
            setChoiceGame(null);
          }}
          onCancel={() => setChoiceGame(null)}
        />
      )}
    </main>
  );
}

function defaultReceiverFor(match: Match, gameNumber: number, serverIndex: 0 | 1): 0 | 1 {
  void match;
  void gameNumber;
  // The new first receiver is whoever served to that player last game: the
  // previous game's first server. The engine's default already encodes that;
  // the receiver is on the opposite side.
  return (1 - serverIndex) as 0 | 1;
}

function servingToLabel(match: Match, state: ReturnType<typeof deriveMatchState>): string {
  const settings = match.settings;
  if (settings.mode === "singles") {
    return `${sideName(settings, state.server)} serving`;
  }
  const receiverSide = (1 - state.server) as Side;
  return `${playerName(settings, state.server, state.serverIndex ?? 0)} serving to ${playerName(
    settings,
    receiverSide,
    state.receiverIndex ?? 0,
  )}`;
}

function ScoreTiles({
  match,
  swapped,
  compact,
}: {
  match: Match;
  swapped: boolean;
  compact: boolean;
}) {
  const state = deriveMatchState(match);
  const settings = match.settings;
  return (
    <section className="mt-4 grid grid-cols-1 gap-3 landscape:grid-cols-2">
      {([0, 1] as Side[]).map((positional) => {
        // Tiles swap sides when players change ends (after each game).
        const side = (swapped ? (1 - positional) : positional) as Side;
        const isServing = state.server === side && state.matchWinner === undefined;
        return (
          <div
            key={positional}
            className={`rounded-2xl border-2 p-4 text-center ${
              isServing
                ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            <p className="truncate text-sm font-medium">{sideName(settings, side)}</p>
            <p className={`mt-1 font-bold tabular-nums ${compact ? "text-6xl" : "text-5xl"}`}>
              {state.currentGame.points[side]}
            </p>
            <div className="mt-2 flex justify-center gap-1">
              {Array.from({ length: gamesToWinMatch(settings.bestOf) }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 rounded-full ${
                    i < state.gameScore[side]
                      ? "bg-blue-600"
                      : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 h-4 text-xs font-semibold text-blue-600 dark:text-blue-400">
              {isServing ? "● Serving" : ""}
            </p>
          </div>
        );
      })}
    </section>
  );
}

function DisplayMode({
  match,
  onExit,
  onUndo,
}: {
  match: Match;
  onExit: () => void;
  onUndo: () => void;
}) {
  const { state } = { state: deriveMatchState(match) };
  const swapped = state.gamesCompleted % 2 === 1;
  const finished = state.matchWinner !== undefined;
  const pressTimer = useRef<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const startPress = () => {
    pressTimer.current = window.setTimeout(() => {
      setMenuOpen(true);
      vibrate(20);
    }, 700);
  };
  const endPress = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  return (
    <main className="fixed inset-0 flex flex-col bg-white dark:bg-slate-950">
      <ScoreTiles match={match} swapped={swapped} compact />
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="flex w-full max-w-xs flex-col gap-2 rounded-2xl bg-white p-4 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                onUndo();
                setMenuOpen(false);
              }}
              className="rounded-xl bg-slate-100 py-3 text-sm dark:bg-slate-800"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onExit();
              }}
              className="rounded-xl bg-slate-100 py-3 text-sm dark:bg-slate-800"
            >
              Exit
            </button>
          </div>
        </div>
      )}
      {!finished && (
        <p className="pb-2 text-center text-xs text-slate-400">
          Hold anywhere for Undo / Exit
        </p>
      )}
      <div
        className="absolute inset-0 -z-10"
        onTouchStart={startPress}
        onTouchEnd={endPress}
        onMouseDown={startPress}
        onMouseUp={endPress}
        onMouseLeave={endPress}
      />
    </main>
  );
}
