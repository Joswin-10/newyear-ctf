import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useGame, type GameProps } from '../useGame';
import './style.css';

const SLUG = 'cipher-chimney';
interface View { done: boolean; cipher?: string; clue?: string; photo?: string }

export default function CipherChimney({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<View>(SLUG, stage, onProgress);
  const [says, setSays] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const res = stage === 1 ? await play('ledger', { digits: data.getAll('digit') }) : await play('phrase', { phrase: data.get('phrase') });
    setSays('problem' in res ? res.problem : res.reply);
  }

  return (
    <div className="game-cipher">
      <Snow />
      <div className="lights" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div>
      {stage === 1 && <><div className="rails" aria-hidden="true" /><div className="train" aria-hidden="true" /></>}
      <main>
        {!view ? <p role="status">{error || 'Opening the case'}</p> : stage === 1 ? (
          <>
            <section className="letter">
              <Decrypt text="Santa’s last letter" />
              <p>Dear Detective,</p>
              <p>Something terrible has happened at the North Pole. One of my letters has been intercepted, and whoever got hold of it has made sure that its contents cannot be understood easily.</p>
              <p>I managed to recover the letter, along with a few fragments of my memory.</p>
              <p>There is something else I remember. The message is not just a message. My old ledger has six empty spaces waiting to be filled.</p>
              <p>Yours,<br />Santa Claus</p>
            </section>
            <h2>Recovered transmission</h2>
            <p className="cipher">{view.cipher}</p>
            <p><em>{view.clue}</em></p>
            {view.done ? <p><Link className="button" to={`/tracks/${SLUG}/stage-2`}>The ledger is full. See the photograph</Link></p> : (
              <form onSubmit={submit}>
                <fieldset>
                  <legend>Santa’s ledger</legend>
                  {Array.from({ length: 6 }, (_, i) => <input key={i} className="slot" name="digit" inputMode="numeric" maxLength={2} required autoComplete="off" aria-label={`Space ${i + 1}`} />)}
                </fieldset>
                <button>Fill the ledger</button>
              </form>
            )}
          </>
        ) : (
          <>
            <section className="letter">
              <Decrypt text={view.done ? 'Case closed' : 'The photograph that remembers'} />
              {view.done ? <p>Santa’s secret is safe, detective.</p> : <>
                <p>Well done, detective! The letter was only the beginning. Santa left behind a photograph before disappearing from the workshop. Nobody knows why he kept it.</p>
                <p><strong>Not everything that exists in a picture can be seen.</strong></p>
                <p>Find what Santa left behind and bring the final phrase back to the workshop.</p>
              </>}
            </section>
            <h2>{view.photo}</h2>
            <p><a className="button" href="/api/games/cipher-chimney/photo" download>Download the photograph</a></p>
            {!view.done && (
              <form className="stack" onSubmit={submit}>
                <label>Final phrase<input name="phrase" required maxLength={80} autoComplete="off" /></label>
                <button>Return to the workshop</button>
              </form>
            )}
          </>
        )}
        {says && !view?.done && <p className="error" role="alert">{says}</p>}
      </main>
    </div>
  );
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The heading "decrypts" itself. */
function Decrypt({ text }: { text: string }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (calm()) return setShown(text);
    let n = 0;
    const timer = window.setInterval(() => {
      n += 2;
      if (n > text.length + 1) window.clearInterval(timer);
      setShown([...text].map((ch, i) => (i < n || ch === ' ' ? ch : '#$%&01<>'[Math.floor(Math.random() * 8)])).join(''));
    }, 40);
    return () => window.clearInterval(timer);
  }, [text]);
  return <h1 aria-label={text}>{shown}</h1>;
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, x = c?.getContext('2d');
    if (!c || !x || calm()) return;
    const size = () => { c.width = c.offsetWidth; c.height = c.offsetHeight; };
    const watch = new ResizeObserver(size);
    watch.observe(c);
    const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 2 + 1 }));
    let frame = 0;
    const fall = (t: number) => {
      x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = '#fff9';
      for (const f of flakes) {
        f.y = (f.y + f.r / 2500) % 1;
        x.beginPath();
        x.arc(f.x * c.width + Math.sin(t / 900 + f.r * 9) * 12, f.y * c.height, f.r, 0, 7);
        x.fill();
      }
      frame = requestAnimationFrame(fall);
    };
    frame = requestAnimationFrame(fall);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, []);
  return <canvas id="snow" ref={ref} style={{ width: '100%', height: '100%' }} aria-hidden="true" />;
}
