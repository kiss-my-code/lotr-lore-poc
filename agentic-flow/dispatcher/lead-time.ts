import type { StatusChange } from './model';

const END_STATUSES: ReadonlySet<string> = new Set(['On Production', 'Done']);

const minutesBetween = (earlier: Date, later: Date) => (later.getTime() - earlier.getTime()) / 60_000;

const formatMinutes = (minutes: number) => {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

export const formatLeadTime = (changes: ReadonlyArray<StatusChange>, now: Date): string | undefined => {
  const startIndex = changes.findIndex((change) => change.to === 'Peer review');
  const start = changes[startIndex];
  if (start === undefined) {
    return undefined;
  }
  const measured = changes.slice(startIndex);
  const endIndex = measured.findIndex((change) => END_STATUSES.has(change.to));
  const finished = endIndex !== -1;
  const timed = finished ? measured.slice(0, endIndex) : measured;
  const end = measured[endIndex]?.at ?? now;
  const minutesByStatus = timed.reduce((totals, change, index) => {
    const until = timed[index + 1]?.at ?? end;
    return totals.set(change.to, (totals.get(change.to) ?? 0) + minutesBetween(change.at, until));
  }, new Map<string, number>());
  const parts = [...minutesByStatus].map(([status, minutes]) => `${status} ${formatMinutes(minutes)}`).join(', ');
  return `lead time ${formatMinutes(minutesBetween(start.at, end))}${finished ? '' : ' so far'} (${parts})`;
};
