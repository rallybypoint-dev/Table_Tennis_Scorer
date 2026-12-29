import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { addPoint, gamesNeeded, undoLastPoint } from "../engine/scoring";
import type { Match, Side } from "../engine/types";
import { getMatch, deleteMatch } from "../repo/matches";
import { useLiveMatch } from "../hooks/useLiveMatch";
import ConfirmDialog, { ChoiceDialog } from "../components/Dialogs";

function playerName(m: Match, side: Side, idx: number): string {
  return m.settings.players?.[side][idx] ?? `P${side + 1}${idx + 1}`;
}

export default function LiveMatch() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Match | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (id) {
      void getMatch(id).then((m) => {
        if (m) setLoaded(m);
        else setMissing(true);
      });
    } else {
      setMissing(true);
    }
  }, [id]);

  if (missing) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
        <p className="text-sm text-slate-500">Match not found.</p>
        <Link to="/" className="text-blue-600 underline">
          Back to matches
        </Link>
      </main>
    );
  }

  if (!loaded) {
    return <main className="flex flex-1 items-center justify-center text-sm text-slate-500">Loading…</main>;
  }

  return <LiveMatchInner initialMatch={loaded} onDelete={() => navigate("/")} />;
}

function LiveMatchInner({
  initialMatch,
  onDelete,
}: {
  initialMatch: Match;
  onDelete: () => void;
}) {
  const { match, state, update, saveError } = useLiveMatch(initialMatch);
  const [choiceGame, setChoiceGame] = useState<number | null>(null);
  const [askedGames, setAskedGames] = useState<Set<number>>(new Set());
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const settings = match.settings;
  const finished = state.matchWinner !== undefined;
  const deciding = state.currentGame.gameNumber === settings.bestOf - 1;

  const maybeAskChoice = () => {
    if (settings.mode !== "doubles") return;
    const g = state.currentGame.gameNumber;
    if (g === 0 || askedGames.has(g)) return;
    setAskedGames((prev) => new Set(prev).add(g));
    setChoiceGame(g);
  };

  const point = (side: Side) => {
    if (finished) return;
    maybeAskChoice();
    update(addPoint(match, side));
  };

  const undo = () => {
    if (match.log.length === 0) return;
    update(undoLastPoint(match));
  };

  const forfeit = (side: Side) => {
    update({ ...match, settings: { ...settings, forfeitSide: side } });
  };

  const applyChoice = (serverIndex: 0 | 1, receiverIndex: 0 | 1) => {
    if (choiceGame === null) return;
    update({
      ...match,
      doublesChoices: { ...match.doublesChoices, [choiceGame]: { serverIndex, receiverIndex } },
    });
    setChoiceGame(null);
  };

  const receiverLabel = () => {
    if (settings.mode !== "doubles") return null;
    const other = (1 - state.server) as Side;
    const idx = state.receiverIndex ?? 0;
    return playerName(match, other, idx);
  };

  const needed = gamesNeeded(settings.bestOf);
  const receiver = receiverLabel();

  return (
    <main className="flex flex-1 flex-col px-3 pb-6 pt-4">
      <div className="flex items-center justify-between text-sm">
        <Link to="/" className="text-blue-600 underline">
          Matches
        </Link>
        <span className="text-slate-500 dark:text-slate-400">
          Best of {settings.bestOf} · first to {needed} games
        </span>
      </div>

      {saveError && (
        <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          {saveError}
        </p>
      )}

      {state.byForfeit ? (
        <p className="mt-4 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          Forfeit: {settings.names[state.matchWinner!]} win {state.gameScore[0]}–{state.gameScore[1]}.
        </p>
      ) : (
        <section className="mt-4 grid grid-cols-2 gap-3">
          {([0, 1] as Side[]).map((side) => {
            const isServing = state.server === side;
            return (
              <div
                key={side}
                className={`rounded-2xl border-2 p-4 text-center ${
                  isServing && !finished
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                <p className="truncate text-sm font-medium">{settings.names[side]}</p>
                <p className="mt-2 text-5xl font-bold tabular-nums">
                  {state.currentGame.points[side]}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Games {state.gameScore[side]}
                </p>
                {isServing && !finished && (
                  <p className="mt-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Serving
                    {settings.mode === "doubles"
                      ? ` · ${playerName(match, side, state.serverIndex ?? 0)}`
                      : ""}
                  </p>
                )}
                {!isServing && !finished && receiver !== null && side === ((1 - state.server) as Side) && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Receiving · {receiver}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {state.endsSwapped && !finished && (
        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          Deciding game — ends changed at 5.
        </p>
      )}

      {!finished && (
        <section className="mt-4 grid grid-cols-2 gap-3">
          {([0, 1] as Side[]).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => point(side)}
              className="rounded-2xl bg-slate-900 py-10 text-lg font-semibold text-white active:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:active:bg-slate-300"
            >
              +1 {settings.names[side]}
            </button>
          ))}
        </section>
      )}

      {finished && (
        <section className="mt-6 rounded-2xl bg-blue-600 p-5 text-center text-white">
          <p className="text-sm uppercase tracking-wide opacity-80">Match won</p>
          <p className="mt-1 text-2xl font-bold">{settings.names[state.matchWinner!]}</p>
          <p className="mt-1 text-lg">
            {state.gameScore[0]}–{state.gameScore[1]}
          </p>
        </section>
      )}

      <section className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={undo}
          disabled={match.log.length === 0}
          className="rounded-xl border border-slate-300 py-3 text-sm font-medium disabled:opacity-40 dark:border-slate-600"
        >
          Undo last point
        </button>
        {!finished && state.byForfeit === false && (
          <button
            type="button"
            onClick={() => setConfirmForfeit(true)}
            className="rounded-xl border border-red-300 py-3 text-sm font-medium text-red-600 dark:border-red-900"
          >
            Forfeit…
          </button>
        )}
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="rounded-xl py-2 text-xs text-slate-500 underline"
        >
          Delete this match
        </button>
      </section>

      {settings.mode === "doubles" && choiceGame !== null && !finished && (
        <ChoiceDialog
          open
          title={`Game ${choiceGame + 1}: who serves first?`}
          body="The pair that received first last game now serves. Choose the first server; the first receiver is the player who served to them last game."
          choices={[
            {
              value: `${0}-${(state.serverIndex ?? 0) ^ 1}`,
              label: `${playerName(match, state.server, 0)} serves`,
            },
            {
              value: `1-${(state.serverIndex ?? 0) ^ 1}`,
              label: `${playerName(match, state.server, 1)} serves`,
            },
          ]}
          onPick={(v) => {
            const [s, r] = v.split("-").map(Number) as [0 | 1, 0 | 1];
            applyChoice(s, r);
          }}
          onCancel={() => setChoiceGame(null)}
        />
      )}

      {confirmForfeit && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50" onClick={() => setConfirmForfeit(false)}>
          <div
            className="mx-auto mb-8 flex w-full max-w-xs flex-col gap-2 rounded-2xl bg-white p-4 shadow-xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-medium">Which side forfeits?</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">The other side wins the match. This cannot be undone.</p>
            {([0, 1] as Side[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setConfirmForfeit(false);
                  forfeit(s);
                }}
                className="rounded-xl bg-slate-100 py-3 text-sm dark:bg-slate-800"
              >
                {settings.names[s]}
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

      <ConfirmDialog
        open={confirmDelete}
        title="Delete match?"
        body="This match will be removed permanently."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          void deleteMatch(match.id).then(onDelete);
        }}
      />

      {deciding && !finished && !state.endsSwapped && (
        <p className="mt-2 text-center text-xs text-slate-400">
          Ends change when a side reaches 5.
        </p>
      )}
    </main>
  );
}
