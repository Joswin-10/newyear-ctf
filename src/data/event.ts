export const EVENT_INFO = {
  name: 'BetaLabs New Year CTF',
  tagline: 'Santa’s last gift of the year is still missing. Seven chapters and one vault stand between your squad and a proper new year.',
};

const inIndia = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', ...options }).format(new Date(iso));

/** "December 26, 2026 • 2:00 PM – 10:00 PM", from the event settings */
export function eventLabel(start?: string, end?: string) {
  if (!start || !end) return ' ';
  const time = { hour: 'numeric', minute: '2-digit' } as const;
  return `${inIndia(start, { dateStyle: 'long' })} • ${inIndia(start, time)} – ${inIndia(end, time)}`;
}

/** The new year being celebrated: a December event counts toward the next one. */
export function newYear(start?: string) {
  if (!start) return null;
  return Number(inIndia(new Date(Date.parse(start) + 31 * 86_400_000).toISOString(), { year: 'numeric' }));
}
