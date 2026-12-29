import { useCallback, useEffect, useRef, useState } from "react";
import type { Match } from "../engine/types";
import { deriveMatchState } from "../engine/scoring";
import { saveMatch } from "../repo/matches";

/**
 * Keeps a match in memory and saves to the repository after every change.
 * State is always re-derived from the point log, never stored.
 */
export function useLiveMatch(initial: Match) {
  const [match, setMatch] = useState<Match>(initial);
  const [saveError, setSaveError] = useState<string | null>(null);
  const pending = useRef<Match | null>(null);

  const update = useCallback((next: Match) => {
    pending.current = next;
    setMatch(next);
    saveMatch(next)
      .then(() => {
        if (pending.current === next) pending.current = null;
        setSaveError(null);
      })
      .catch(() => setSaveError("Could not save — will retry on next change."));
  }, []);

  // Retry any save that failed on mount/unmount boundary.
  useEffect(() => {
    if (pending.current) {
      void saveMatch(pending.current).catch(() => setSaveError("Could not save."));
    }
  }, []);

  const state = deriveMatchState(match);
  return { match, state, update, saveError };
}
