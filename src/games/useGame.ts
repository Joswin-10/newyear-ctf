import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, hubApi } from '../api/hubApi';
import type { MoveResult } from '../types/ui';

export interface GameProps {
  stage: 1 | 2;
  /** Call when points, stages or hints may have changed. */
  onProgress: () => void;
}

/** One stage of one game: what the server lets this team see, and a way to make a move. */
export function useGame<View extends { done: boolean }>(slug: string, stage: 1 | 2, onProgress: () => void) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState('');
  const moves = useRef(0);
  const progress = useRef(onProgress);
  progress.current = onProgress;

  // Teammates share the game, so keep asking what changed. A reply that raced a move is dropped.
  useEffect(() => {
    let live = true;
    const load = async () => {
      const at = moves.current;
      try {
        const res = await hubApi.gameState<View>(slug, stage);
        if (!live || at !== moves.current) return;
        setView((old) => {
          if (old && !old.done && res.view.done) queueMicrotask(() => progress.current());
          return res.view;
        });
        setError('');
      } catch (err) {
        if (live) setError(err instanceof ApiError ? err.message : 'Can’t reach the server. Trying again.');
      }
    };
    setView(null);
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 8000);
    return () => { live = false; window.clearInterval(timer); };
  }, [slug, stage]);

  const play = useCallback(async (action: string, body: object = {}): Promise<MoveResult<View> | { problem: string }> => {
    moves.current += 1;
    try {
      const res = await hubApi.play<View>(slug, stage, action, body);
      moves.current += 1;
      setView(res.view);
      if (res.solved || res.forfeited || res.wrong) progress.current();
      return res;
    } catch (err) {
      return { problem: err instanceof ApiError ? err.message : 'Can’t reach the server. Try again.' };
    }
  }, [slug, stage]);

  return { view, error, play };
}
