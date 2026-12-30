import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Match } from "../engine/types";
import { deriveMatchState } from "../engine/scoring";
import { matchTitle, sideName } from "../lib/display";
import { deleteAllMatches, deleteMatch, listMatches } from "../repo/matches";
import ConfirmDialog from "../components/Dialogs";

type Tab = "play" | "history" | "settings";

export default function Home() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("play");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [toDelete, setToDelete] = useState<Match | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const reload = () => {
    listMatches()
      .then(setMatches)
      .catch(() => setMatches([]));
  };
  useEffect(reload, []);

  const live = matches?.filter((m) => deriveMatchState(m).matchWinner === undefined) ?? [];
  const done = matches?.filter((m) => deriveMatchState(m).matchWinner !== undefined) ?? [];

  return (
    <main className="flex min-h-full flex-col px-4 pb-24 pt-8">
      <h1 className="text-2xl font-bold tracking-tight">Table Tennis Scorer</h1>

      {tab === "play" && (
        <section className="mt-6 flex flex-col gap-3">
          {live.length > 0 && (
            <button
              type="button"
              onClick={() => navigate(`/match/${live[0].id}`)}
              className="rounded-2xl bg-blue-600 py-4 text-base font-semibold text-white active:bg-blue-700"
            >
              Resume match
              <span className="mt-0.5 block text-xs font-normal opacity-80">
                {matchTitle(live[0].settings)}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate("/new")}
            className="rounded-2xl border-2 border-blue-600 py-4 text-base font-semibold text-blue-600 active:bg-blue-50 dark:active:bg-blue-950"
          >
            New match
          </button>
          {done.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("history")}
              className="rounded-2xl border border-slate-300 py-3.5 text-sm font-medium dark:border-slate-600"
            >
              Match history
              <span className="ml-1 text-xs text-slate-500">({done.length})</span>
            </button>
          )}
        </section>
      )}

      {tab === "history" && (
        <section className="mt-6 flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Finished matches
          </h2>
          {matches === null ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : done.length === 0 ? (
            <p className="text-sm text-slate-500">No finished matches yet.</p>
          ) : (
            done.map((m) => {
              const s = deriveMatchState(m);
              return (
                <div key={m.id} className="flex items-stretch gap-2">
                  <Link
                    to={`/match/${m.id}`}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700"
                  >
                    <span className="font-medium">{sideName(m.settings, 0)}</span>
                    <span className="mx-1 text-slate-400">v</span>
                    <span className="font-medium">{sideName(m.settings, 1)}</span>
                    <span className="ml-2 text-sm text-slate-500">
                      {s.gameScore[0]}–{s.gameScore[1]}
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete ${matchTitle(m.settings)}`}
                    onClick={() => setToDelete(m)}
                    className="rounded-xl border border-slate-200 px-3 text-sm text-red-600 dark:border-slate-700"
                  >
                    Delete
                  </button>
                </div>
              );
            })
          )}
          <button
            type="button"
            onClick={() => setTab("play")}
            className="mt-2 self-start text-sm text-blue-600 underline"
          >
            Back
          </button>
        </section>
      )}

      {tab === "settings" && (
        <section className="mt-6 flex flex-col gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Settings
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Matches are stored only on this device. No accounts, no analytics.
          </p>
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <p className="text-sm font-medium">Delete all data</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Removes every match on this device.
            </p>
            <button
              type="button"
              onClick={() => setConfirmAll(true)}
              className="mt-3 rounded-xl border border-red-300 px-4 py-2 text-sm font-medium text-red-600 dark:border-red-900"
            >
              Delete all
            </button>
          </div>
          <button
            type="button"
            onClick={() => setTab("play")}
            className="self-start text-sm text-blue-600 underline"
          >
            Back
          </button>
        </section>
      )}

      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md border-t border-slate-200 bg-white/95 dark:border-slate-700 dark:bg-slate-900/95">
        {(
          [
            ["play", "Play"],
            ["history", "History"],
            ["settings", "Settings"],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 py-3 text-sm font-medium ${
              tab === key ? "text-blue-600" : "text-slate-500"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete match?"
        body="This match will be removed permanently."
        confirmLabel="Delete"
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) void deleteMatch(toDelete.id).then(reload);
          setToDelete(null);
        }}
      />

      <ConfirmDialog
        open={confirmAll}
        title="Delete all matches?"
        body="Every match on this device will be removed. This cannot be undone."
        confirmLabel="Delete all"
        destructive
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          void deleteAllMatches().then(() => {
            setConfirmAll(false);
            reload();
          });
        }}
      />
    </main>
  );
}
