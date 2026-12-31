import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useGame, type GameProps } from '../useGame';
import { Frosty, type Part } from './Frosty';
import './style.css';

const SLUG = 'santas-secret-app';

const SMALL_TALK: Record<Part, string[]> = {
  hat: ['Easy! You tip a hat, you don’t slap it.', 'That was more of a pat than a tip.'],
  nose: ['Hee! That tickles.', 'It’s a real carrot, you know.', 'Again? Go on, then.'],
  scarf: ['Mind the scarf. Grandma knitted it.', 'Cosy.'],
  'button-top': ['Genuine coal, that one.'],
  'button-mid': ['Right in the snacks.'],
  'button-low': ['That one is always coming loose.'],
};

export default function SecretApp(props: GameProps) {
  return <div className="game-app">{props.stage === 1 ? <Snowman {...props} /> : <Workshop {...props} />}</div>;
}

function Snowman({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<{ done: boolean; level: number; levels: number; clue: string }>(SLUG, stage, onProgress);
  const [says, setSays] = useState('');
  const busy = useRef(false);
  const trail = useRef<string[]>([]);
  const chat = useRef(0);
  if (!view) return <p className="centre" role="status">{error || 'Waking Frosty up'}</p>;
  const { done, level, levels, clue } = view;

  function tap(part: Part) {
    if (busy.current) return;
    trail.current.push(part);
    const lines = SMALL_TALK[part];
    setSays(lines[chat.current++ % lines.length] ?? '');
  }

  async function hold(part: Part) {
    if (busy.current || done) return;
    const moves = [...trail.current, `${part}:long`];
    trail.current = [];
    busy.current = true;
    const res = await play('trail', { level, trail: moves });
    busy.current = false;
    setSays('problem' in res ? res.problem : res.reply);
  }

  return (
    <div className="night">
      <div className="snowfall" aria-hidden="true" />
      <header>
        <h1>Santa’s Secret App</h1>
        <p>{done ? 'Stage 1 cleared' : `Stage 1, level ${level} of ${levels}`}</p>
        <div className="flakes" aria-hidden="true">
          {Array.from({ length: levels }, (_, i) => <i key={i} className={done || i + 1 < level ? 'lit' : ''} />)}
        </div>
      </header>
      <div className="speech">
        {!done && <p className="clue">“{clue}”</p>}
        <p className="chatter" role="status">{says || (done ? 'Off you go, then!' : 'Frosty only opens the workshop to people with manners.')}</p>
      </div>
      <Frosty onTap={tap} onHold={hold} />
      {done && (
        <div className="won">
          <div className="slip"><div>
            <h2>Frosty lets you in</h2>
            <p>The workshop door is open for your team.</p>
            <Link className="btn" to={`/tracks/${SLUG}/stage-2`}>Go to the workshop</Link>
          </div></div>
        </div>
      )}
    </div>
  );
}

interface Bench {
  done: boolean;
  riddles: string[];
  stamps: { club: string; track: string; zone: string; letter: string }[];
}

function Workshop({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<Bench>(SLUG, stage, onProgress);
  const [entry, setEntry] = useState('');
  const [says, setSays] = useState('');
  const [busy, setBusy] = useState(false);
  const [misses, setMisses] = useState(0);
  if (!view) return <p className="centre" role="status">{error || 'Opening the workshop'}</p>;

  async function unlock(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await play('unlock', { passcode: entry });
    setBusy(false);
    if ('problem' in res) return setSays(res.problem);
    setSays(res.reply);
    if (res.wrong) setMisses((n) => n + 1);
  }

  return (
    <div className="bench">
      <header>
        <h1>The elf’s lockbox</h1>
        <p>{view.done ? 'Stage 2 cleared' : 'Stage 2. One word opens the box.'}</p>
      </header>

      <section className="box-side">
        <Lockbox open={view.done} key={misses} rattle={misses > 0 && !view.done} />
        {view.done ? (
          <div className="slip"><div>
            <h2>The box is open</h2>
            <p>The Gift Piece is on your team page.</p>
          </div></div>
        ) : (
          <form className="ask" onSubmit={unlock}>
            <label htmlFor="passcode">Passcode</label>
            <div className="row">
              <input id="passcode" value={entry} onChange={(e) => setEntry(e.target.value)} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} required />
              <button className="btn" disabled={busy}>Try the lock</button>
            </div>
            <p className="problem" role="alert">{says}</p>
          </form>
        )}
      </section>

      <section className="log">
        <h2>The sleigh’s flight log</h2>
        <ol>{view.riddles.map((line) => <li key={line}>{line}</li>)}</ol>
      </section>
      <section className="post">
        <h2>Stamps from the eight stops</h2>
        <p>
          Each stop sent me one letter of the passcode. The post office pushed every letter forward
          by its zone rate, starting again at A after Z, and I never wrote the rates down.{' '}
          <Link to={`/tracks/${SLUG}/stage-1`}>Frosty</Link> has a good view of them.
        </p>
        <ul>
          {view.stamps.map((s) => (
            <li key={s.club} className={`stamp zone-${s.zone}`}>
              <div>
                <span className="zone">Zone {s.zone}</span>
                <b>{s.letter}</b>
                <strong>{s.club}</strong>
                <span>{s.track}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Lockbox({ open, rattle }: { open: boolean; rattle: boolean }) {
  return (
    <svg className={`lockbox${open ? ' open' : ''}${rattle ? ' rattle' : ''}`} viewBox="0 0 300 190" role="img" aria-label={open ? 'An open box' : 'A locked wooden box'}>
      <ellipse className="glow" cx="150" cy="84" rx="100" ry="46" />
      <g className="lid"><path d="M34 86 V62 Q34 30 66 30 H234 Q266 30 266 62 V86Z" /><path className="strap" d="M70 30 H92 V86 H70Z M208 30 H230 V86 H208Z" /></g>
      <rect className="body" x="34" y="86" width="232" height="92" rx="4" />
      <path className="grain" d="M34 116 H266 M34 148 H266" />
      <path className="strap" d="M70 86 H92 V178 H70Z M208 86 H230 V178 H208Z" />
      <rect className="plate" x="128" y="76" width="44" height="52" rx="6" />
      <path className="hole" d="M150 92 a8 8 0 0 1 5 14 l3 12 h-16 l3 -12 a8 8 0 0 1 5 -14Z" />
    </svg>
  );
}
