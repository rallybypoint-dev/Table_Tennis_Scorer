import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createMatch, type BestOf, type MatchSettings } from "../engine/types";
import { saveMatch } from "../repo/matches";

const BEST_OF_OPTIONS: BestOf[] = [3, 5, 7];

export default function NewMatch() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<MatchSettings["mode"]>("singles");
  const [bestOf, setBestOf] = useState<BestOf>(5);
  const [names, setNames] = useState<[string, string]>(["Player 1", "Player 2"]);
  const [doublesNames, setDoublesNames] = useState<[string, string][]>([
    ["A1", "A2"],
    ["B1", "B2"],
  ]);
  const [firstServer, setFirstServer] = useState<0 | 1>(0);
  const [firstServerIndex, setFirstServerIndex] = useState<0 | 1>(0);
  const [firstReceiverIndex, setFirstReceiverIndex] = useState<0 | 1>(0);
  const [error, setError] = useState<string | null>(null);

  const label = (side: 0 | 1, i: number) =>
    mode === "doubles" ? doublesNames[side][i] : names[side];

  const start = async () => {
    const trimmed =
      mode === "singles"
        ? (names.map((n) => n.trim() || "Player") as [string, string])
        : (["Pair A", "Pair B"] as [string, string]);
    const playerNames = doublesNames.map((pair) =>
      pair.map((n) => n.trim() || "Player"),
    ) as [[string, string], [string, string]];
    if (mode === "doubles" && new Set(playerNames.flat()).size < 4) {
      setError("Give each of the four players a name.");
      return;
    }
    const settings: MatchSettings = {
      mode,
      names: trimmed,
      players: mode === "doubles" ? playerNames : undefined,
      bestOf,
      firstServer,
      firstServerIndex: mode === "doubles" ? firstServerIndex : undefined,
      firstReceiverIndex: mode === "doubles" ? firstReceiverIndex : undefined,
      forfeitSide: null,
    };
    const match = createMatch(settings);
    try {
      await saveMatch(match);
      navigate(`/match/${match.id}`);
    } catch {
      setError("Could not save the match.");
    }
  };

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pb-8 pt-6">
      <h1 className="text-2xl font-bold tracking-tight">New match</h1>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Mode
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["singles", "doubles"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-xl border py-3 text-sm font-medium capitalize ${
                mode === m
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 dark:border-slate-600"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Best of
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {BEST_OF_OPTIONS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBestOf(b)}
              className={`rounded-xl border py-3 text-sm font-medium ${
                bestOf === b
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 dark:border-slate-600"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {mode === "singles" ? "Players" : "Pair names"}
        </h2>
        {mode === "singles" ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[0, 1].map((s) => (
              <input
                key={s}
                type="text"
                value={names[s]}
                onChange={(e) =>
                  setNames((prev) => {
                    const next = [...prev] as [string, string];
                    next[s] = e.target.value;
                    return next;
                  })
                }
                placeholder={`Player ${s + 1}`}
                maxLength={20}
                className="rounded-xl border border-slate-300 px-3 py-3 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[0, 1].map((side) =>
              [0, 1].map((i) => (
                <input
                  key={`${side}-${i}`}
                  type="text"
                  value={doublesNames[side][i]}
                  onChange={(e) =>
                    setDoublesNames((prev) => {
                      const next = prev.map((p) => [...p] as [string, string]);
                      next[side][i] = e.target.value;
                      return next;
                    })
                  }
                  placeholder={`Side ${side === 0 ? "A" : "B"} player ${i + 1}`}
                  maxLength={20}
                  className="rounded-xl border border-slate-300 px-3 py-3 text-sm dark:border-slate-600 dark:bg-slate-900"
                />
              )),
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Who serves first?
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[0, 1].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFirstServer(s as 0 | 1)}
              className={`rounded-xl border py-3 text-sm font-medium ${
                firstServer === s
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 dark:border-slate-600"
              }`}
            >
              {mode === "doubles" ? `Side ${s === 0 ? "A" : "B"}` : names[s] || `Side ${s + 1}`}
            </button>
          ))}
        </div>
      </section>

      {mode === "doubles" && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            First server / first receiver (doubles)
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div>
              <p className="mb-1 text-xs text-slate-500 dark:text-slate-400">Server</p>
              {[0, 1].map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setFirstServerIndex(i as 0 | 1)}
                  className={`mb-1 w-full rounded-xl border py-2 text-xs font-medium ${
                    firstServerIndex === i
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {label(firstServer, i) || `Player ${i + 1}`}
                </button>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs text-slate-500 dark:text-slate-400">Receiver</p>
              {[0, 1].map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setFirstReceiverIndex(i as 0 | 1)}
                  className={`mb-1 w-full rounded-xl border py-2 text-xs font-medium ${
                    firstReceiverIndex === i
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {label((1 - firstServer) as 0 | 1, i) || `Player ${i + 1}`}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="button"
        onClick={() => void start()}
        className="mt-2 rounded-2xl bg-blue-600 py-4 text-base font-semibold text-white active:bg-blue-700"
      >
        Start match
      </button>
    </main>
  );
}
