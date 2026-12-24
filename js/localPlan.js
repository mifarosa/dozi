// Which reminders the phone app schedules as its own notifications (app/src/notify.js). Pure, so it is tested in Node.
import { remainingQ } from './store.js';
import { pendingTimes } from './reminders.js';
import { learnedAskFor } from './learned.js';
import { dayKey } from './dates.js';

const DAYS_AHEAD = 6; // iOS keeps at most 64 scheduled notifications, so only the next few days are planned
const REPEAT_DAYS = 2; // hourly repeats and the "taken two days in a row?" question are planned for today and tomorrow only
const MAX_SCHEDULED = 60;
const LAST_REPEAT_MIN = 22 * 60; // repeats stop here so nobody is woken at night; the reminder itself is always sent
const HOUR = 60;

const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const clock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// Taking the whole day's dose early also covers the reminders that come later today.
function takenCovers(m, time, now) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const taken = m.log.filter((e) => e.t >= start).reduce((sum, e) => sum + e.q, 0);
  const upcoming = m.times.filter((x) => x > clock(now));
  const passed = m.times.length - upcoming.length;
  // doses taken beyond what the passed times need cover the next ones, one dose each
  const spare = Math.floor((taken - passed * m.dose) / m.dose);
  return upcoming.indexOf(time) >= 0 && upcoming.indexOf(time) < spare;
}

// The reminders of the next days as [{ at: Date, time, repeat, items }], soonest first.
//   time    the reminder time they belong to ('08:00'); repeat 0 is the reminder itself, 1, 2, ... its hourly repeats
//   kind    'ask' for the "taken two days in a row?" question, otherwise a reminder
//   nag     also plan "still not taken" repeats every hour (until 22:00 or the medicine's next reminder time)
// Today's reminders that a dose taken today already covers are left out, repeats included.
export function plan(meds, now = new Date(), { nag = false } = {}) {
  const mains = [];
  const repeats = [];
  for (const m of meds) {
    if (m.shelved || remainingQ(m) <= 0) continue;
    // The "taken two days in a row, today too?" question (js/learned.js), for medicines without reminder times.
    // Tomorrow's is known as soon as today's dose is logged; taking the dose cancels it (the plan is made again).
    for (let d = 0; d < REPEAT_DAYS; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const ask = learnedAskFor(m, day);
      if (!ask) continue;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(ask.time.slice(0, 2)), Number(ask.time.slice(3, 5)));
      if (at > now) mains.push({ at, time: ask.time, repeat: 0, kind: 'ask', items: [{ medId: m.id, name: m.name, dose: m.dose, time: ask.time, repeat: 0, kind: 'ask' }] });
    }
    if (!m.times?.length) continue;
    const times = [...new Set(m.times)].sort();
    const stillPending = new Set(pendingTimes(m, now)); // today's passed times that no dose covers
    for (let d = 0; d <= DAYS_AHEAD; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      for (const time of times) {
        const base = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes(time) / 60), minutes(time) % 60);
        const item = (repeat) => ({
          medId: m.id, name: m.name, dose: m.dose, time, repeat,
        });
        if (d === 0) {
          if (base <= now ? !stillPending.has(time) : takenCovers(m, time, now)) continue; // a dose covers this one
        }
        if (base > now) mains.push({ at: base, time, repeat: 0, items: [item(0)] });
        if (nag && d < REPEAT_DAYS) {
          const next = times.map(minutes).filter((x) => x > minutes(time)).sort((a, b) => a - b)[0];
          for (let k = 1; ; k++) {
            const slot = minutes(time) + k * HOUR;
            if (slot > LAST_REPEAT_MIN || (next !== undefined && slot >= next)) break;
            const at = new Date(base.getTime() + k * HOUR * 60000);
            if (at > now) repeats.push({ at, time, repeat: k, items: [item(k)] });
          }
        }
      }
    }
  }
  // The reminders themselves come first; the repeats only fill what is left of the limit.
  const kept = mains.sort((a, b) => a.at - b.at).slice(0, MAX_SCHEDULED);
  for (const r of repeats.sort((a, b) => a.at - b.at)) if (kept.length < MAX_SCHEDULED) kept.push(r);
  // Slots at the same moment and repeat are one notification (medicines at the same time share it).
  const merged = new Map();
  for (const s of kept) {
    const key = `${dayKey(s.at)}|${s.time}|${s.repeat}|${s.kind || ''}`;
    if (!merged.has(key)) merged.set(key, { ...s, items: [] });
    merged.get(key).items.push(...s.items);
  }
  return [...merged.values()].sort((a, b) => a.at - b.at || a.repeat - b.repeat);
}
