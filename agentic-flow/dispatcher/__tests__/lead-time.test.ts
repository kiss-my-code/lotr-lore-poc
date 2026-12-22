import { formatLeadTime } from '../lead-time';
import type { StatusChange } from '../model';

const now = new Date('2026-12-05T12:00:00Z');
const at = (time: string) => new Date(`2026-12-05T${time}:00Z`);
const change = (to: string, time: string): StatusChange => ({ to, at: at(time) });

test('measures from Peer review to On Production, with the time spent in each status', () => {
  const changes = [
    change('Peer review', '08:00'),
    change('Building', '08:25'),
    change('Merged', '10:35'),
    change('On Production', '11:20'),
    change('Done', '11:50'),
  ];

  expect(formatLeadTime(changes, now)).toBe('lead time 3 h 20 min (Peer review 25 min, Building 2 h 10 min, Merged 45 min)');
});

test('says "so far" for a ticket that has not reached On Production yet', () => {
  const changes = [change('Peer review', '10:50'), change('Building', '11:05')];

  expect(formatLeadTime(changes, now)).toBe('lead time 1 h 10 min so far (Peer review 15 min, Building 55 min)');
});

test('adds up the time of a status the ticket went back to', () => {
  const changes = [
    change('Peer review', '08:00'),
    change('Building', '08:10'),
    change('Peer review', '09:00'),
    change('Building', '09:20'),
    change('Merged', '10:00'),
    change('On Production', '10:05'),
  ];

  expect(formatLeadTime(changes, now)).toBe('lead time 2 h 5 min (Peer review 30 min, Building 1 h 30 min, Merged 5 min)');
});

test('ends at Done for a ticket that went to Done without On Production', () => {
  const changes = [change('Peer review', '08:00'), change('Building', '08:30'), change('Done', '09:00')];

  expect(formatLeadTime(changes, now)).toBe('lead time 1 h (Peer review 30 min, Building 30 min)');
});

test('says nothing for a ticket that never reached Peer review', () => {
  expect(formatLeadTime([], now)).toBeUndefined();
});
