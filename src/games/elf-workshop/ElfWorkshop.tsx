import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useGame, type GameProps } from '../useGame';
import hero from './hero.svg';
import { ElfScene } from './scene.js';
import './style.css';

const SLUG = 'elf-workshop';
interface View { done: boolean; triesLeft: number; potential: number; comment?: string; title?: string | null }
type Play = ReturnType<typeof useGame<View>>['play'];

export default function ElfWorkshop(props: GameProps) {
  return <div className="game-elf">{props.stage === 1 ? <Whispers {...props} /> : <Ledger {...props} />}</div>;
}

function Whispers({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<View>(SLUG, stage, onProgress);
  const scene = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState(false);
  const ready = !!view;

  useEffect(() => {
    if (!ready || !scene.current) return;
    ElfScene.mount(scene.current, { onFifthRing: () => void play('bell'), onElfHold: () => setPeek(true) });
  }, [ready, play]);

  // Half of the key is a real comment in the page, the other half becomes the real tab title.
  const { comment, title } = view ?? {};
  useEffect(() => {
    if (!comment) return;
    const node = document.createComment(` ${comment} `);
    document.body.prepend(node);
    return () => node.remove();
  }, [comment]);
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = title;
    return () => { document.title = before; };
  }, [title]);

  return (
    <>
      <section className="hero">
        <div>
          <div className="hero-eyebrow">Santa’s Lost Gift · Midnight Shift</div>
          <h1>The Elf Workshop: Midnight Shift</h1>
          <p className="hero-story">The elves left in a hurry. Something here still remembers.</p>
        </div>
        <div className="hero-art"><img src={hero} alt="Moonlit snowy elf workshop cabin with warm glowing windows and gold lights" /></div>
      </section>
      <section className="card section-block">
        <div className="section-head"><div><span className="step-num">Chapter I</span><h2>Whispers After Dark</h2></div></div>
        {!view ? <p role="status">{error || 'Lighting the lamps'}</p> : <>
          <div id="workshop-scene" ref={scene} aria-label="A dark wooden toy workshop" />
          {view.done ? <p style={{ marginTop: 16 }}><Link className="btn btn-green" to={`/tracks/${SLUG}/stage-2`}>Passed. Open Chapter II</Link></p> : <KeyForm view={view} play={play} />}
        </>}
      </section>
      <Rules />
      {peek && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="peek-title" onClick={(e) => e.target === e.currentTarget && setPeek(false)}>
          <div className="card modal-card">
            <h3 id="peek-title">Source Comment</h3>
            <div className="riddle-box" style={{ fontStyle: 'normal', wordBreak: 'break-word', fontFamily: 'var(--font-mono)', fontSize: '0.92rem' }}>{comment}</div>
            <button type="button" className="btn btn-primary" onClick={() => setPeek(false)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}

function Ledger({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<View>(SLUG, stage, onProgress);
  return (
    <>
      <section className="card section-block">
        <div className="section-head"><div><span className="step-num">Chapter II</span><h2>The Forgotten Ledger</h2></div></div>
        <p className="dim" style={{ marginBottom: 14 }}>Follow the elf’s riddle to find the ledger.</p>
        <div className="stage2-riddle" role="note" aria-label="A riddle from an elf">
          <span className="riddle-elf" aria-hidden="true">🧝</span>
          <p>
            I hold the name of every toy.<br />
            Santa checks me for each girl and boy.<br />
            Two small words with a dash between,<br />
            add me in the URL with a / to be seen.
          </p>
        </div>
        {!view ? <p role="status">{error || 'Turning the dusty cover'}</p> : view.done ? <p className="feedback feedback-ok">Passed. The workshop has given your team its Gift Piece.</p> : <KeyForm view={view} play={play} />}
      </section>
      <Rules />
    </>
  );
}

export function KeyForm({ view, play }: { view: View; play: Play }) {
  const [key, setKey] = useState('');
  const [says, setSays] = useState('');
  const [busy, setBusy] = useState(false);

  async function offer(e: FormEvent) {
    e.preventDefault();
    if (!key.trim()) return setSays('Offer a key in the form SANTA{...}.');
    setBusy(true);
    const res = await play('offer', { key });
    setBusy(false);
    setSays('problem' in res ? res.problem : res.reply);
  }
  return (
    <form onSubmit={offer} noValidate>
      <div className="submit-row">
        <input className="mono" type="text" value={key} onChange={(e) => setKey(e.target.value)} maxLength={120} placeholder="SANTA{...}" aria-label="Key" autoComplete="off" spellCheck={false} />
        <button className="btn btn-green" disabled={busy}>{busy ? 'Listening...' : 'Offer the Key'}</button>
      </div>
      <div className="meta-stats">
        <span>{view.triesLeft ? `Potential: ${view.potential} pts` : 'Unscored (0 pts)'}</span>
        <span>Scored tries left: {view.triesLeft}</span>
      </div>
      {says && <div className="feedback feedback-err" role="alert">{says}</div>}
    </form>
  );
}

function Rules() {
  const rules = [
    ['Format:', <>Keys follow <span className="code-chip">SANTA&#123;SOME_WORDS&#125;</span>.</>],
    ['Tries:', 'Three scored tries per chapter (−25 per miss). After three, the chapter scores 0, though you may keep trying for the Gift Piece.'],
    ['Whispers:', '3 hints per chapter (10 pts early, or free at +1h, +2h, +4h).'],
  ] as const;
  return (
    <section className="card-navy section-block" aria-labelledby="rules-title">
      <h2 id="rules-title">Rules and Fair Play</h2>
      <div className="rules-grid">
        {rules.map(([name, text], i) => <div className="rule-item" key={name}><span className="rule-dot">{i + 1}</span><div><strong>{name}</strong> {text}</div></div>)}
      </div>
    </section>
  );
}
