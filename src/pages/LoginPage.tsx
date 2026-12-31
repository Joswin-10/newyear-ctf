import { Navigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Lock } from 'lucide-react';
import villageBand from '../assets/newyear-village.png';
import { useHub } from '../context/HubContext';

const GOOGLE_ERRORS: Record<string, string> = {
  domain: 'That is not a college account. Choose your college Google account and try again.',
  cancelled: 'Sign-in was cancelled. Try again when you are ready.',
  failed: 'Google sign-in did not finish. Please try again.',
};

function GoogleButton() {
  return (
    <a
      href="/api/auth/google"
      className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white py-3 text-sm font-medium text-[#1f1f1f] transition hover:bg-[#f7f0e6]"
    >
      <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      Sign in with Google
    </a>
  );
}

export function LoginPage() {
  const [params] = useSearchParams();
  const { config, user } = useHub();
  const error = GOOGLE_ERRORS[params.get('error') ?? ''];

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="velvet-sky relative flex min-h-[calc(100vh-4.5rem)] flex-col justify-between overflow-hidden">
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12 sm:px-6">
        <div className="ivory-card w-full rounded-[2rem] p-8 text-center sm:p-9">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#c9a05b]/60 bg-[#590c1c] text-[#e3c288] shadow-sm">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="font-display mt-4 text-3xl font-semibold text-[#260910]">Sign in to play</h1>
          <p className="mt-1 text-sm text-[#6f414b]">
            Use your college email{config && ` (@${config.collegeDomains.join(' or @')})`}. Next, you will form or join a team.
          </p>
          <GoogleButton />
          {error && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-[#7e152b]/25 bg-[#fbf0f2] p-3 text-left text-xs font-medium text-[#590c1c]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>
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
