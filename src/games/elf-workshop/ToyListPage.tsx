import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useHub } from '../../context/HubContext';
import { useGame } from '../useGame';
import { KeyForm } from './ElfWorkshop';
import { ToyList } from './toy-list.js';
import './style.css';

interface View { done: boolean; triesLeft: number; potential: number; hiddenRow: string; santa: string }

/** The page the elf's riddle points to: /toy-list */
export default function ToyListPage() {
  const { refreshAll, games } = useHub();
  const { view, error, play } = useGame<View>('elf-workshop', 2, useCallback(() => void refreshAll(), [refreshAll]));
  const scene = useRef<HTMLDivElement>(null);
  const { hiddenRow, santa } = view ?? {};
  const piece = games.find((g) => g.slug === 'elf-workshop')?.giftPiece;

  useEffect(() => {
    if (!scene.current || !hiddenRow || !santa) return;
    ToyList.mount(scene.current);
    const row = document.createElement('li');
    row.style.display = 'none';
    row.dataset.serverHiddenRow = 'true';
    row.textContent = hiddenRow;
    scene.current.querySelector('[data-missing]')?.after(row);

    console.log('Someone is listening.');
    const w = window as unknown as { askSanta?: () => string };
    w.askSanta = () => {
      console.log('Santa speaks in code.');
      return santa;
    };
    return () => { delete w.askSanta; };
  }, [hiddenRow, santa]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="game-elf">
        {!view ? (
          <section className="card">
            <h2>{error ? 'Sealed Pages' : 'The Forgotten Ledger'}</h2>
            <p className="muted" role="status">{error ? `The ledger will not open for strangers. ${error}` : 'Turning the dusty cover...'}</p>
            {error && <Link className="btn btn-primary" to="/tracks/elf-workshop">Return to the Hall</Link>}
          </section>
        ) : (
          <>
            <div ref={scene} />
            <section className="card" style={{ marginTop: 20 }}>
              {view.done ? <>
                <h2>The Workshop Relinquishes Its Gift Piece</h2>
                <p className="muted">Keep this fragment safe. Six of seven unlock Santa’s vault.</p>
                <code className="code-chip">{piece}</code>
              </> : <>
                <h2>Offer the Key</h2>
                <KeyForm view={view} play={play} />
              </>}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
