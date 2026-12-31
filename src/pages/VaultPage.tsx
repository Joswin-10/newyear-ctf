import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Gift,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import moonImg from '../assets/moon.png';
import { ApiError, hubApi } from '../api/hubApi';
import { useHub } from '../context/HubContext';
import type { VaultStatus } from '../types/ui';

export function VaultPage() {
  const { team, refreshAll } = useHub();
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await hubApi.getVaultStatus();
      setStatus(res);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus, team?.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!passphrase.trim()) {
      setMessage({ kind: 'error', text: 'Enter the final passphrase before submitting.' });
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const res = await hubApi.submitVault(passphrase);
      if (res.unlocked) {
        setMessage({ kind: 'success', text: res.message });
        setPassphrase('');
        await Promise.all([loadStatus(), refreshAll()]);
      } else {
        setMessage({ kind: 'error', text: res.message });
      }
    } catch (err) {
      setMessage({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to verify passphrase.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="velvet-sky min-h-[calc(100vh-4.5rem)] pb-16 pt-12 text-[#faf5ee]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center">
          <div className="paper-shadow motion-safe-float mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-[#e3c288]/70 bg-[#faf5ee]/10 backdrop-blur-sm">
            <img src={moonImg} alt="" aria-hidden="true" className="h-14 w-14 object-contain" />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.3em] text-[#e3c288]">
            Final Chapter • +{status?.vaultBonus ?? 500} pts bonus
          </p>
          <h1 className="font-display mt-1 text-5xl font-medium tracking-tight sm:text-6xl">
            The Midnight <em className="italic text-[#f1dec0]">Vault</em>
          </h1>
          <div
            className="ornament-rule mx-auto mt-4 max-w-xs text-[10px] text-[#e3c288]"
            aria-hidden="true"
          >
            ◆
          </div>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#faf5ee]/82 sm:text-base">
            {status?.riddle ??
              'Collect Gift Pieces from Stage 2 solves and assemble the final passphrase.'}
          </p>
        </div>

        <div className="ivory-card mt-10 rounded-[2rem] p-6 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#590c1c]/12 pb-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#a67c3b]">
              Gift Pieces Required: {status?.minPiecesRequired ?? 6} of {status?.totalTracks ?? 6}
              </p>
              <p className="font-display mt-0.5 text-2xl font-semibold text-[#260910]">
                {status?.earnedCount ?? 0} / {status?.totalTracks ?? 5} Gift Pieces Earned
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c9a05b]/45 bg-[#faf4e4] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6f4f12]">
              {status?.opened ? (
                <>
                  <Unlock className="h-3.5 w-3.5 text-[#1d5e44]" aria-hidden="true" />
                  Unsealed
                </>
              ) : status?.eligible ? (
                <>
                  <Unlock className="h-3.5 w-3.5 text-[#a67c3b]" aria-hidden="true" />
                  Ready to Attempt
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-[#590c1c]" aria-hidden="true" />
                  Sealed
                </>
              )}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(status?.tracks ?? []).map((track) => {
              const piece = status?.earnedPieces.find((p) => p.gameId === track.slug);
              return (
                <div
                  key={track.slug}
                  className={`rounded-2xl border px-3 py-2.5 text-xs ${
                    track.cleared
                      ? 'border-[#1d5e44]/25 bg-[#eef7f2] text-[#164a35]'
                      : 'border-[#590c1c]/10 bg-[#faf5ee] text-[#6f414b]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {track.cleared ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
                    )}
                    <span className="truncate">{track.title}</span>
                  </div>
                  {piece && (
                    <p className="mt-1 flex items-center gap-1 font-mono text-[11px] font-bold tracking-wider">
                      <Gift className="h-3 w-3" aria-hidden="true" />
                      {piece.word}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {status?.opened ? (
            <div className="mt-8 rounded-3xl border border-[#1d5e44]/25 bg-[#eef7f2] p-8 text-center text-[#164a35]">
              <Sparkles className="mx-auto h-9 w-9 text-[#1d5e44]" aria-hidden="true" />
              <h2 className="font-display mt-3 text-3xl font-semibold italic">
                The Vault Is Unsealed!
              </h2>
              <p className="mt-2 text-sm">
                Awarded +{status.awardedPoints ?? status.vaultBonus} pts to your team. Recorded on
                the hub server clock.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4">
              <div>
                <label
                  htmlFor="vault-passphrase"
                  className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4a0917]"
                >
                  Final Vault Passphrase
                </label>
                <div className="relative mt-2">
                  <input
                    id="vault-passphrase"
                    type={showPassphrase ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={200}
                    disabled={!team || !status?.eligible || submitting}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder={
                      !team
                        ? 'Sign in and join a team first'
                        : status?.eligible
                          ? 'Enter the assembled passphrase'
                          : `Collect ${status?.minPiecesRequired ?? 6} Gift Pieces to unlock this input`
                    }
                    className="w-full rounded-full border border-[#590c1c]/20 bg-[#faf5ee] py-3.5 pl-5 pr-12 font-mono text-sm text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((prev) => !prev)}
                    aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7c535b] hover:text-[#590c1c]"
                  >
                    {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {message && (
                <div
                  role={message.kind === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-2 rounded-2xl border p-3.5 text-xs ${
                    message.kind === 'success'
                      ? 'border-[#1d5e44]/25 bg-[#eef7f2] text-[#164a35]'
                      : 'border-[#7e152b]/25 bg-[#fbf0f2] text-[#590c1c]'
                  }`}
                >
                  {message.kind === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{message.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!team || !status?.eligible || submitting}
                className="w-full rounded-full border border-[#c9a05b]/45 bg-[#590c1c] py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#faf5ee] shadow-md transition hover:bg-[#3d0611] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Verifying…' : 'Attempt Vault Unlock'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
