import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Match } from "../engine/types";
import { deriveMatchState } from "../engine/scoring";
import { deleteAllMatches, deleteMatch, listMatches } from "../repo/matches";
import ConfirmDialog from "../components/Dialogs";

export default function Home() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [toDelete, setToDelete] = useState<Match | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const reload = () => {
    listMatches()
      .then(setMatches)
      .catch(() => setMatches([]));
  };

  useEffect(reload, []);

  return (
    <main className="flex flex-1 flex-col px-4 pb-6 pt-8">
      <h1 className="text-2xl font-bold tracking-tight">Table Tennis Scorer</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Courtside scoring, works offline.
      </p>

      <Link
        to="/new"
        className="mt-6 flex items-center justify-center rounded-2xl bg-blue-600 py-4 text-base font-semibold text-white active:bg-blue-700"
      >
        New match
      </Link>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Saved matches
      </h2>

      {matches === null ? (
        <p className="mt-3 text-sm text-slate-500">Loading…</p>
      ) : matches.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          No matches yet. Start one above.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {matches.map((m) => {
            const s = deriveMatchState(m);
            return (
              <li key={m.id} className="flex items-stretch gap-2">
                <Link
                  to={`/match/${m.id}`}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700"
                >
                  <span className="font-medium">
                    {m.settings.names[0]} v {m.settings.names[1]}
                  </span>
                  <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
                    {s.matchWinner !== undefined
                      ? `${s.gameScore[0]}–${s.gameScore[1]} · finished`
                      : `Game ${s.currentGame.gameNumber + 1} · ${s.currentGame.points[0]}–${s.currentGame.points[1]}`}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={`Delete ${m.settings.names[0]} v ${m.settings.names[1]}`}
                  onClick={() => setToDelete(m)}
                  className="rounded-xl border border-slate-200 px-3 text-red-600 dark:border-slate-700"
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {matches && matches.length > 0 && (
        <button
          type="button"
          onClick={() => setConfirmAll(true)}
          className="mt-6 self-start text-sm text-red-600 underline"
        >
          Delete all matches
        </button>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete match?"
        body={
          toDelete
            ? `${toDelete.settings.names[0]} v ${toDelete.settings.names[1]} will be removed. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            void deleteMatch(toDelete.id).then(reload);
          }
          setToDelete(null);
        }}
      />

      <ConfirmDialog
        open={confirmAll}
        title="Delete all matches?"
        body="All singles matches will be removed. This cannot be undone."
        confirmLabel="Delete all"
        destructive
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          void deleteAllMatches().then(reload);
          setConfirmAll(false);
        }}
      />
    </main>
  );
}
