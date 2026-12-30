import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createMatch, DEFAULT_PLAYERS, type BestOf, type Match, type MatchSettings } from "../engine/types";
import { saveMatch } from "../repo/matches";
import { isStarted } from "../lib/display";

const BEST_OF_OPTIONS: BestOf[] = [3, 5, 7];

interface Props {
  /** When editing an existing match (Setup from the match screen). */
  existing?: Match;
}

export default function Setup({ existing }: Props) {
  return existing ? <SetupInner existing={existing} /> : <SetupNew />;
}

function SetupNew() {
  const navigate = useNavigate();

  const start = async (settings: MatchSettings) => {
    const match = createMatch(settings);
    await saveMatch(match);
    navigate(`/match/${match.id}`);
  };

  return (
    <SetupForm
      initialPlayers={DEFAULT_PLAYERS}
      locked={false}
      onSubmit={start}
    />
  );
}

function SetupInner({ existing }: { existing: Match }) {
  const navigate = useNavigate();
  return (
    <SetupForm
      initialPlayers={existing.settings.players}
      initialMode={existing.settings.mode}
      initialBestOf={existing.settings.bestOf}
      initialFirstServer={existing.settings.firstServer}
      initialFirstServerIndex={existing.settings.firstServerIndex}
      initialFirstReceiverIndex={existing.settings.firstReceiverIndex}
      locked={isStarted(existing)}
      onSubmit={async (settings) => {
        const next: Match = { ...existing, settings };
        await saveMatch(next);
        navigate(`/match/${next.id}`);
      }}
    />
  );
}

interface SetupFormProps {
  initialPlayers?: [[string, string], [string, string]];
  initialMode?: MatchSettings["mode"];
  initialBestOf?: BestOf;
  initialFirstServer?: 0 | 1;
  initialFirstServerIndex?: 0 | 1;
  initialFirstReceiverIndex?: 0 | 1;
  locked: boolean;
  onSubmit: (settings: MatchSettings) => void | Promise<void>;
}

function SetupForm({
  initialPlayers = DEFAULT_PLAYERS,
  initialMode = "singles",
  initialBestOf = 5,
  initialFirstServer = 0,
  initialFirstServerIndex = 0,
  initialFirstReceiverIndex = 0,
  locked,
  onSubmit,
}: SetupFormProps) {
  const [mode, setMode] = useState(initialMode);
  const [players, setPlayers] = useState(initialPlayers);
  const [bestOf, setBestOf] = useState<BestOf>(initialBestOf);
  const [firstServer, setFirstServer] = useState<0 | 1>(initialFirstServer);
  const [firstServerIndex, setFirstServerIndex] = useState<0 | 1>(initialFirstServerIndex);
  const [firstReceiverIndex, setFirstReceiverIndex] = useState<0 | 1>(initialFirstReceiverIndex);
  const [saving, setSaving] = useState(false);

  const setPlayer = (side: 0 | 1, idx: 0 | 1, value: string) =>
    setPlayers((prev) => {
      const next = prev.map((p) => [...p] as [string, string]) as [[string, string], [string, string]];
      next[side][idx] = value;
      return next;
    });

  const submit = async () => {
    setSaving(true);
    const cleaned = players.map((pair) =>
      pair.map((n, i) => n.trim() || DEFAULT_PLAYERS[0][i]),
    ) as [[string, string], [string, string]];
    await onSubmit({
      mode,
      players: cleaned,
      bestOf,
      firstServer,
      firstServerIndex: mode === "doubles" ? firstServerIndex : undefined,
      firstReceiverIndex: mode === "doubles" ? firstReceiverIndex : undefined,
      forfeitSide: null,
    });
  };

  const optionClass = (active: boolean) =>
    `rounded-xl border py-3 text-sm font-medium ${
      active
        ? "border-blue-600 bg-blue-600 text-white"
        : "border-slate-300 dark:border-slate-600"
    } ${locked ? "opacity-50" : ""}`;

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pb-8 pt-6">
      {locked && (
        <p className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          Match in progress — only names can be changed.
        </p>
      )}

      <section className={locked ? "pointer-events-none opacity-50" : ""}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Mode
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["singles", "doubles"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={optionClass(mode === m)}>
              {m === "singles" ? "Singles" : "Doubles"}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Player names
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[0, 1].map((side) =>
            [0, 1].map((i) => (
              <input
                key={`${side}-${i}`}
                type="text"
                value={players[side][i]}
                onChange={(e) => setPlayer(side as 0 | 1, i as 0 | 1, e.target.value)}
                placeholder={DEFAULT_PLAYERS[side][i]}
                maxLength={20}
                disabled={mode === "singles" && i === 1}
                className="rounded-xl border border-slate-300 px-3 py-3 text-sm dark:border-slate-600 dark:bg-slate-900 disabled:opacity-40"
              />
            )),
          )}
        </div>
      </section>

      <section className={locked ? "pointer-events-none opacity-50" : ""}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Best of
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {BEST_OF_OPTIONS.map((b) => (
            <button key={b} type="button" onClick={() => setBestOf(b)} className={optionClass(bestOf === b)}>
              {b}
            </button>
          ))}
        </div>
      </section>

      <section className={locked ? "pointer-events-none opacity-50" : ""}>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Serves first
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[0, 1].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFirstServer(s as 0 | 1)}
              className={optionClass(firstServer === s)}
            >
              {players[s as 0 | 1][0]}
            </button>
          ))}
        </div>
      </section>

      {mode === "doubles" && (
        <section className={locked ? "pointer-events-none opacity-50" : ""}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            First server (doubles)
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[0, 1].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setFirstServerIndex(i as 0 | 1)}
                className={optionClass(firstServerIndex === i)}
              >
                {players[firstServer][i]}
              </button>
            ))}
          </div>
        </section>
      )}

      {mode === "doubles" && (
        <section className={locked ? "pointer-events-none opacity-50" : ""}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Receives first (doubles)
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[0, 1].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setFirstReceiverIndex(i as 0 | 1)}
                className={optionClass(firstReceiverIndex === i)}
              >
                {players[(1 - firstServer) as 0 | 1][i]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Receiving side is {firstServer === 0 ? "B" : "A"} (opposite of first server); pick which
            of that pair receives.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={saving}
        className="mt-2 rounded-2xl bg-blue-600 py-4 text-base font-semibold text-white active:bg-blue-700 disabled:opacity-50"
      >
        {locked ? "Save names" : "Start match"}
      </button>
    </main>
  );
}
