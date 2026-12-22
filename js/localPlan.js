// Which reminders the phone app schedules as its own notifications (app/src/notify.js). Pure, so it is tested in Node.
import { remainingQ } from './store.js';
import { dayKey } from './dates.js';

const DAYS_AHEAD = 6; // iOS keeps at most 64 scheduled notifications, so only the next few days are planned
const MAX_SCHEDULED = 60;

// The reminders of the next days as [{ at, time, items }], soonest first. Today's reminders that a dose taken
// today already covers are left out.
export function plan(meds, now = new Date()) {
  const slots = new Map(); // 'YYYY-MM-DD|HH:MM' -> { at, items }
  for (const m of meds) {
    if (m.shelved || remainingQ(m) <= 0 || !m.times?.length) continue;
    for (let d = 0; d <= DAYS_AHEAD; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      for (const time of m.times) {
        const [h, min] = time.split(':').map(Number);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, min);
        if (at <= now) continue;
        // A dose already taken today covers the reminders of today that have not come yet.
        if (d === 0 && takenCovers(m, time, now)) continue;
        const key = `${dayKey(at)}|${time}`;
        if (!slots.has(key)) slots.set(key, { at, time, items: [] });
        slots.get(key).items.push({ medId: m.id, name: m.name, dose: m.dose, time, repeat: 0 });
      }
    }
  }
  return [...slots.values()].sort((a, b) => a.at - b.at).slice(0, MAX_SCHEDULED);
}

// Taking the whole day's dose early also covers the reminders that come later today.
function takenCovers(m, time, now) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const taken = m.log.filter((e) => e.t >= start).reduce((sum, e) => sum + e.q, 0);
  const upcoming = m.times.filter((t) => t > `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
  const passed = m.times.length - upcoming.length;
  // doses taken beyond what the passed times need cover the next ones, one dose each
  const spare = Math.floor((taken - passed * m.dose) / m.dose);
  return upcoming.indexOf(time) >= 0 && upcoming.indexOf(time) < spare;
}

