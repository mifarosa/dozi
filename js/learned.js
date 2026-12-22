// "Taken two days in a row": when a medicine was taken on each of the last two days, the app asks on
// the third day whether it is going to be taken today. Pure functions, shared by the app and the
// notification server (which runs them on wall-clock timestamps, like the other reminder logic).
import { startOfDay, addDays, dayKey, pad2 } from './dates.js';
import { remainingQ } from './store.js';

const ASK_FROM = 8 * 60; // never ask before 08:00 ...
const ASK_UNTIL = 22 * 60; // ... or after 22:00, whenever the doses were taken

export const minToHhmm = (min) => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;

// Minute of the day of the first intake between two moments, or null when there was none.
function firstIntakeMin(m, from, to) {
  const times = m.log.filter((e) => e.q > 0 && e.t >= from && e.t < to).map((e) => e.t);
  if (!times.length) return null;
  const d = new Date(Math.min(...times));
  return d.getHours() * 60 + d.getMinutes();
}

// The question for one DAY about one medicine (the day containing `day`), or null. Whether the time has already
// come is not looked at: the phone app uses this to plan the question ahead.
//   { time: 'HH:MM' }   the moment to ask: the earlier of the last two days' first intakes, kept within
//                        08:00-22:00. Asking at the earlier one means the question comes before the dose.
// Nothing is asked when the medicine already has reminder times (it is followed with notifications anyway),
// is on the shelf or used up, was taken that day, was already answered "not today" (`learnNo`), or missed a
// day: the streak has to be the two days before.
export function learnedAskFor(m, day) {
  if (!m || m.shelved || remainingQ(m) <= 0) return null;
  if ((m.times || []).length) return null; // already reminded every day: no need to ask
  const start = startOfDay(day).getTime();
  if (m.learnNo === dayKey(day)) return null;
  if (m.log.some((e) => e.q > 0 && e.t >= start && e.t < start + 86400000)) return null;
  const d1 = startOfDay(addDays(day, -1)).getTime();
  const d2 = startOfDay(addDays(day, -2)).getTime();
  const a = firstIntakeMin(m, d1, start);
  const b = firstIntakeMin(m, d2, d1);
  if (a === null || b === null) return null;
  return { time: minToHhmm(Math.min(ASK_UNTIL, Math.max(ASK_FROM, Math.min(a, b)))) };
}

// The question to ask now about one medicine, or null: the question of today, once its time has come.
export function learnedAsk(m, now = new Date()) {
  const ask = learnedAskFor(m, now);
  if (!ask) return null;
  const min = Number(ask.time.slice(0, 2)) * 60 + Number(ask.time.slice(3, 5));
  return now.getHours() * 60 + now.getMinutes() < min ? null : ask;
}
