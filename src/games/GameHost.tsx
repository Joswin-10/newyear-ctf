import { Suspense, lazy, useEffect, useRef, useState, type ComponentType } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { GameProps } from './useGame';

const native: Record<string, ComponentType<GameProps>> = {
  'santas-secret-app': lazy(() => import('./secret-app/SecretApp')),
  'cipher-chimney': lazy(() => import('./cipher-chimney/CipherChimney')),
  'elf-workshop': lazy(() => import('./elf-workshop/ElfWorkshop')),
  'ai-ds-games': lazy(() => import('./ai-ds/AiDs')),
};

/** Larger plain-JavaScript games, served by our own server and signed in with the same cookie. */
const framed: Record<string, (stage: 1 | 2) => string> = {
  qubit: () => '/games/qubit/index.html?v=2#rooms',
  'rudolph-the-robot': (stage) => `/games/rudolph/index.html?v=2#stage${stage}`,
  'santas-sleigh-tracker': (stage) => `/games/sleigh/stage${stage}/index.html?v=2`,
};

const SleighAnswer = lazy(() => import('./SleighAnswer'));

export function GameHost({ slug, title, stage, onProgress }: GameProps & { slug: string; title: string }) {
  const Native = native[slug];
  return (
    <Suspense fallback={<p className="ivory-card rounded-3xl p-10 text-center text-sm text-[#6f414b]">Loading game…</p>}>
      {Native ? <Native key={stage} stage={stage} onProgress={onProgress} />
        : framed[slug] ? <Frame src={framed[slug](stage)} title={title} onProgress={onProgress} /> : null}
      {slug === 'santas-sleigh-tracker' && stage === 1 && <SleighAnswer stage={1} onProgress={onProgress} />}
    </Suspense>
  );
}

function Frame({ src, title, onProgress }: { src: string; title: string; onProgress: () => void }) {
  const [large, setLarge] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === 'hub:refresh') onProgress();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onProgress]);

  useEffect(() => {
    if (!large) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setLarge(false); };
    window.addEventListener('keydown', close);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', close); document.body.style.overflow = ''; };
  }, [large]);

  return (
    <section className={large ? 'fixed inset-0 z-50 flex flex-col bg-[#24030a]' : 'overflow-hidden rounded-3xl border border-[#590c1c]/20 bg-[#24030a]'}>
      <div className="flex justify-end px-3 py-2">
        <button
          type="button"
          onClick={() => setLarge((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#e3c288]/40 px-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#faf5ee] hover:bg-white/10"
        >
          {large ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {large ? 'Smaller' : 'Full screen'}
        </button>
      </div>
      <iframe ref={frame} src={src} title={title} allow="clipboard-write" className={`block w-full border-0 bg-[#0b1020] ${large ? 'flex-1' : 'h-[85vh] min-h-[540px]'}`} />
    </section>
  );
}
