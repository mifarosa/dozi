// Data for the "what time did I take it" chart: one row per day, one mark per entry.
// Pure; the drawing lives in views/timeChart.js.
import { dayKey, addDays, startOfDay } from './dates.js';

export const minuteOfDay = (ms) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};

// Position along the 24 hour axis, 0..1.
export const dayFraction = (minutes) => Math.min(1, Math.max(0, minutes / 1440));

const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function rowFor(date, byDay, planned) {
  const key = dayKey(date);
  const items = (byDay.get(key) || []).slice().sort((a, b) => a.t - b.t)
    .map((e) => ({ ...e, minutes: minuteOfDay(e.t) }));
  return { key, date, items, planned: planned.map(toMinutes) };
}

function groupByKey(entries) {
  const map = new Map();
  for (const e of entries) {
    if (!map.has(e.key)) map.set(e.key, []);
    map.get(e.key).push(e);
  }
  return map;
}

// Every day of a month, oldest first. The current month stops at today: days that have
// not happened yet carry no information and only make the chart longer.
export function monthRows(entries, year, month, now = new Date(), planned = []) {
  const byDay = groupByKey(entries);
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const today = startOfDay(now);
  const end = last > today && year === today.getFullYear() && month === today.getMonth() ? today : last;
  const rows = [];
  for (let d = first; d <= end; d = addDays(d, 1)) rows.push(rowFor(d, byDay, planned));
  return rows;
}

// One week from its Monday, oldest first, stopping at today: days that have not happened
// yet carry nothing.
export function weekRows(entries, start, now = new Date(), planned = []) {
  const byDay = groupByKey(entries);
  const today = startOfDay(now);
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d > today) break;
    rows.push(rowFor(d, byDay, planned));
  }
  return rows;
}

// The last `days` days ending today, oldest first.
export function lastDaysRows(entries, days, now = new Date(), planned = []) {
  const byDay = groupByKey(entries);
  const today = startOfDay(now);
  const rows = [];
  for (let i = days - 1; i >= 0; i--) rows.push(rowFor(addDays(today, -i), byDay, planned));
  return rows;
}

// Marks that would touch sideways get their own lane (a thin track inside the row), so several
// things taken together at 08:00 all stay visible instead of hiding each other.
// items must be sorted by time; minGap is the least distance, in minutes, that keeps two marks apart.
export function assignLanes(items, minGap) {
  const lastAt = []; // minutes of the last mark placed in each lane
  const placed = items.map((it) => {
    let lane = lastAt.findIndex((at) => it.minutes - at >= minGap);
    if (lane === -1) lane = lastAt.length;
    lastAt[lane] = it.minutes;
    return { ...it, lane };
  });
  return { items: placed, lanes: Math.max(1, lastAt.length) };
}

export const hasMarks = (rows) => rows.some((r) => r.items.length > 0);

// ---- line chart: days across, time of day down (early at the top) ----

// The vertical range: the taken and planned times with some air, whole hours, at least 6 hours tall, so
// two doses 30 minutes apart are far enough apart to see. Returns { from, to, step } in minutes.
export function timeAxis(rows) {
  const all = rows.flatMap((r) => [...r.items.map((i) => i.minutes), ...r.planned]);
  if (!all.length) return { from: 6 * 60, to: 22 * 60, step: 180 };
  let from = Math.floor((Math.min(...all) - 45) / 60) * 60;
  let to = Math.ceil((Math.max(...all) + 45) / 60) * 60;
  from = Math.max(0, from);
  to = Math.min(1440, to);
  if (to - from < 360) {
    const mid = (from + to) / 2;
    from = Math.max(0, Math.round((mid - 180) / 60) * 60);
    to = Math.min(1440, from + 360);
    from = Math.max(0, to - 360);
  }
  const span = to - from;
  const step = span <= 480 ? 60 : span <= 960 ? 120 : 180;
  // Start and end on a multiple of the step, so the labels read 06, 08, 10 ... and not 07, 09, 11.
  return { from: Math.floor(from / step) * step, to: Math.min(1440, Math.ceil(to / step) * step), step };
}

// Which dose of the day a time belongs to ("the morning one", "the evening one"): times are cut into
// groups wherever two taken times are at least `gap` minutes apart, over the whole period.
export function slotOf(rows, gap = 120) {
  const all = rows.flatMap((r) => r.items.map((i) => i.minutes)).sort((a, b) => a - b);
  const cuts = [];
  for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] >= gap) cuts.push((all[i] + all[i - 1]) / 2);
  return { count: cuts.length + 1, of: (minutes) => cuts.filter((c) => minutes > c).length };
}

// The lines to draw: one series per dose slot, split into runs of consecutive days (a day without that
// dose ends the run, so a missed dose is a gap, not a slope). Further doses in the same slot on one day
// are `extra` and drawn as points only. Too many slots (more than 4) means no lines: just points.
export function lineSeries(rows, gap = 120) {
  const slots = slotOf(rows, gap);
  if (slots.count > 4) return { runs: [], extra: rows.flatMap((r, col) => r.items.map((item) => ({ col, item }))) };
  const runs = [];
  const extra = [];
  for (let s = 0; s < slots.count; s++) {
    let run = [];
    rows.forEach((r, col) => {
      const mine = r.items.filter((i) => slots.of(i.minutes) === s);
      if (!mine.length) {
        if (run.length) runs.push(run);
        run = [];
        return;
      }
      run.push({ col, item: mine[0] });
      mine.slice(1).forEach((item) => extra.push({ col, item }));
    });
    if (run.length) runs.push(run);
  }
  return { runs, extra };
}
