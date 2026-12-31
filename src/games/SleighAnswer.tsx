import { useState, type FormEvent } from 'react';
import { useGame, type GameProps } from './useGame';

/** The club's dashboard has no answer box, so the hub supplies one under it. */
export default function SleighAnswer({ stage, onProgress }: GameProps) {
  const { view, play } = useGame<{ done: boolean }>('santas-sleigh-tracker', stage, onProgress);
  const [answer, setAnswer] = useState('');
  const [says, setSays] = useState('');
  if (!view || view.done) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const res = await play('decode', { answer });
    setSays('problem' in res ? res.problem : res.reply);
  }
  return (
    <form onSubmit={submit} className="ivory-card mt-6 rounded-3xl p-6">
      <label htmlFor="sleigh-answer" className="font-display text-2xl font-semibold text-[#260910]">What is SLEIGH-01 saying?</label>
      <div className="mt-3 flex flex-wrap gap-2">
        <input id="sleigh-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={60} autoComplete="off" spellCheck={false} required
          className="min-w-0 flex-1 basis-60 rounded-full border border-[#590c1c]/20 bg-[#faf5ee] px-5 py-3 font-mono text-sm uppercase text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none" />
        <button className="rounded-full bg-[#590c1c] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee] hover:bg-[#3d0611]">Send decoded message</button>
      </div>
      <p role="status" className="mt-2 text-sm font-semibold text-[#590c1c]">{says}</p>
    </form>
  );
}
