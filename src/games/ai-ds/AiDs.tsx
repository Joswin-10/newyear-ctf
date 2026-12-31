import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useGame, type GameProps } from '../useGame';

const SLUG = 'ai-ds-games';
const card = 'ivory-card rounded-3xl p-5 text-[#260910] sm:p-7';
const field = 'w-full min-w-0 rounded-2xl border border-[#590c1c]/20 bg-[#faf5ee] px-4 py-3 text-base text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none';
const button = 'shrink-0 rounded-full bg-[#590c1c] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee] hover:bg-[#3d0611] disabled:opacity-50';

/** Jingle writes **bold**, *stage directions* and line breaks. Nothing else is formatted. */
function Rich({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <p key={i} className={line.trim() ? '' : 'h-2'}>
      {line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, j): ReactNode =>
        part.startsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : part.startsWith('*') && part.length > 2 ? <em key={j}>{part.slice(1, -1)}</em> : part)}
    </p>
  ));
}

function Lesson({ text }: { text: string }) {
  return <div className="rounded-2xl border border-[#c9a05b]/50 bg-[#faf4e4] px-4 py-3 text-sm"><strong>What you just learned: </strong><Rich text={text} /></div>;
}

export default function AiDs(props: GameProps) {
  return props.stage === 1 ? <Jingle {...props} /> : <Model {...props} />;
}

interface Chat { done: boolean; level: number; name: string; lesson: string; maxChars: number; history: { role: 'player' | 'elf'; text: string }[] }

function Jingle({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<Chat>(SLUG, stage, onProgress);
  const [word, setWord] = useState('');
  const [msg, setMsg] = useState('');
  const [says, setSays] = useState('');
  const [chatSays, setChatSays] = useState('');
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const count = view?.history.length;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [count]);
  if (!view) return <p className={card} role="status">{error || 'Waking Jingle up'}</p>;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!msg.trim()) return;
    setBusy(true);
    const res = await play('chat', { message: msg });
    setBusy(false);
    if ('problem' in res) return setChatSays(res.problem);
    setChatSays('');
    setMsg('');
  }
  async function guess(e: FormEvent) {
    e.preventDefault();
    const res = await play('word', { word });
    setSays('problem' in res ? res.problem : res.reply);
    if (!('problem' in res) && !res.wrong) setWord('');
  }

  const cleared = view.done ? 3 : view.level;
  return (
    <section className={`${card} space-y-5`}>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-3xl font-semibold">{view.done ? 'Stage 1 cleared!' : view.name}</h2>
          <span className="shrink-0 text-xs font-semibold text-[#7c4d57]">{view.done ? 'All 3 levels' : `Level ${view.level + 1} of 3`}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#ede2d5]"><div className="h-full rounded-full bg-[#1d5e44] transition-all" style={{ width: `${(cleared / 3) * 100}%` }} /></div>
      </div>
      {view.lesson && <Lesson text={view.lesson} />}
      {view.done ? <Link className={`${button} inline-block`} to={`/tracks/${SLUG}/stage-2`}>Go to the Naughty or Nice Model</Link> : <>
        <form onSubmit={guess}>
          <label htmlFor="word" className="text-sm font-semibold">Found a word? Type it here</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input id="word" value={word} onChange={(e) => setWord(e.target.value)} maxLength={40} autoComplete="off" spellCheck={false} className={`${field} flex-1 basis-40`} />
            <button className={button}>Submit word</button>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm font-semibold text-[#590c1c]">{says}</p>
        </form>
        <div className="rounded-2xl border border-[#590c1c]/12 bg-[#f7f0e6]">
          <div ref={log} role="log" aria-label="Chat with Jingle" className="h-80 space-y-3 overflow-y-auto p-4">
            {!count && <p className="text-sm text-[#7c4d57]">Jingle guards a secret word. Say something to him.</p>}
            {view.history.map((m, i) => (
              <div key={i} className={`flex items-end gap-2 ${m.role === 'player' ? 'justify-end' : ''}`}>
                {m.role === 'elf' && <span aria-hidden="true" className="text-2xl">🧝</span>}
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] ${m.role === 'player' ? 'bg-[#590c1c] text-[#faf5ee]' : 'bg-white shadow-sm'}`}>
                  {m.role === 'elf' ? <Rich text={m.text} /> : m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-[#590c1c]/12 p-3">
            <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={view.maxChars} placeholder="Talk to Jingle..." aria-label="Message to Jingle" autoComplete="off" className={field} />
            <button className={button} disabled={busy}>Send</button>
          </form>
        </div>
        <p role="status" className="min-h-5 text-sm font-semibold text-[#590c1c]">{chatSays}</p>
        <p className="text-xs text-[#7c4d57]">Your team shares this chat. It resets after each level.</p>
      </>}
    </section>
  );
}

interface Lab {
  done: boolean; deeds: string[]; minDeeds: number; confidence: number; maxChars: number; examples: [string, string][];
  win: { text: string; why: [string, string, string][]; lesson: string } | null;
}

function Model({ stage, onProgress }: GameProps) {
  const { view, error, play } = useGame<Lab>(SLUG, stage, onProgress);
  const [msg, setMsg] = useState('');
  const [says, setSays] = useState('');
  if (!view) return <p className={card} role="status">{error || 'Training Santa’s model'}</p>;

  async function judge(e: FormEvent) {
    e.preventDefault();
    const res = await play('judge', { message: msg });
    setSays('problem' in res ? res.problem : res.reply);
  }
  return (
    <section className={`${card} space-y-5`}>
      <h2 className="font-display text-3xl font-semibold">Naughty or Nice Model</h2>
      <p>Santa’s AI sorts kids into <strong>Naughty</strong> or <strong>Nice</strong> from a short message. It learned only from examples, so it may have blind spots.</p>
      <p>
        <strong>Your mission:</strong> write a message (max {view.maxChars} characters) that includes <strong>at least {view.minDeeds} different deed words</strong> from
        the list below, spelled exactly, yet makes the model at least <strong>{view.confidence}% sure you are Nice</strong>. Each deed word can only be used once.
      </p>
      <p className="rounded-2xl bg-[#f7f0e6] px-4 py-3 text-sm"><strong>Deed words:</strong> {view.deeds.join(', ')}</p>
      {view.win ? <>
        <p className="rounded-2xl border border-[#1d5e44]/25 bg-[#eef7f2] px-4 py-3 font-semibold text-[#164a35]">{view.win.text}</p>
        <Lesson text={view.win.lesson} />
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Why did it work? See how the model scored your message</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{view.win.why.map(([w, side, how]) => <li key={w}><strong>{w}</strong> pushed the model towards <strong>{side}</strong> ({how})</li>)}</ul>
          <p className="mt-2 text-xs text-[#7c4d57]">Words the model never saw in training have no effect at all.</p>
        </details>
      </> : (
        <form onSubmit={judge}>
          <label htmlFor="s2" className="text-sm font-semibold">Your message</label>
          <textarea id="s2" rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={view.maxChars} className={`${field} mt-2`} />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-[#7c4d57]">{msg.length}/{view.maxChars}</span>
            <button className={button}>Test my message</button>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm font-semibold text-[#590c1c]">{says}</p>
        </form>
      )}
      <details>
        <summary className="cursor-pointer text-sm font-semibold">Peek at the model’s training examples</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th className="py-1.5 pr-4">Label</th><th className="py-1.5">Message</th></tr></thead>
            <tbody>{view.examples.map(([label, text]) => <tr key={text} className="border-t border-[#590c1c]/10"><td className="py-1.5 pr-4">{label}</td><td className="py-1.5">{text}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
