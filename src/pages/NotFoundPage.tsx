import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import villageBand from '../assets/newyear-village.png';
import moonImg from '../assets/moon.png';

export function NotFoundPage() {
  return (
    <div className="velvet-sky relative flex min-h-[calc(100vh-4.5rem)] flex-col justify-between overflow-hidden text-[#faf5ee]">
      <div className="relative z-10 mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <img
          src={moonImg}
          alt=""
          aria-hidden="true"
          className="h-14 w-14 object-contain opacity-90"
        />
        <p className="font-display mt-4 text-7xl font-medium italic text-[#e3c288]">404</p>
        <h1 className="font-display mt-1 text-3xl font-medium">Off the Map</h1>
        <p className="mt-2 text-sm text-[#faf5ee]/80">
          That trail vanished into the snowdrift. Return safely to base camp.
        </p>
        <Link
          to="/"
          className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#e3c288]/60 bg-[#faf5ee] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#4a0917] transition hover:bg-[#f1dec0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back Home
        </Link>
      </div>

      <div className="relative z-10 flex justify-center">
        <img
          src={villageBand}
          alt=""
          aria-hidden="true"
          className="paper-shadow-sm block w-full max-w-5xl select-none object-contain object-bottom px-2"
        />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2.5 bg-[#faf5ee]" />
      </div>
    </div>
  );
}
