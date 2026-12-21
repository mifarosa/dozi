// "What time did I take it" line chart: one column per day (oldest on the left), the time of day runs
// down the side with the early hours at the top. Each entry is a mark whose shape AND color tell its
// kind, so identity never depends on color alone. With `lines`, the doses of one dose slot ("the morning
// one") are joined by a line; a missed day breaks it. Reminder times are dashed horizontal guides with a
// soft band around them. Columns are buttons: tapping one selects that day (the list below it is the
// chart's table view). Returns markup only.
import { esc } from '../html.js';
import { dayFmt } from '../dates.js';
import { t, dayNames } from '../i18n.js';
import { assignLanes, timeAxis, lineSeries } from '../timeline.js';
import { kindLabel } from '../history.js';

// The SVG scales to the card (about 264 px wide on the narrowest phone), so the marks stay near 8 px.
const W = 284;
const X0 = 32; // left edge of the plot (room for the hour labels)
const X1 = 280;
const TOP = 10;
const PLOT_H = 190;
const BOTTOM = 26; // room for the day labels
const MARK = 12; // height one mark needs, used to decide when two on one day need side lanes
const BAND = 60; // minutes either side of a reminder time that still count as on time

const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Mark geometry per kind. Shapes are 9-12 units across so they stay at least 8 px on a 320 px phone.
function markSvg(kind, cx, cy, title) {
  const tt = `<title>${esc(title)}</title>`;
  const cls = `tc-mark tc-${kind}`;
  switch (kind) {
    case 'supplement':
      return `<rect class="${cls}" x="${(cx - 4.5).toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" width="9" height="9" rx="1">${tt}</rect>`;
    case 'tea':
      return `<polygon class="${cls}" points="${cx.toFixed(1)},${(cy - 6.5).toFixed(1)} ${(cx + 6.5).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + 6.5).toFixed(1)} ${(cx - 6.5).toFixed(1)},${cy.toFixed(1)}">${tt}</polygon>`;
    case 'other':
      return `<polygon class="${cls}" points="${cx.toFixed(1)},${(cy - 6).toFixed(1)} ${(cx + 6).toFixed(1)},${(cy + 5).toFixed(1)} ${(cx - 6).toFixed(1)},${(cy + 5).toFixed(1)}">${tt}</polygon>`;
    default:
      return `<circle class="${cls} tc-med" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5">${tt}</circle>`;
  }
}

function legendIcon(kind) {
  const shape = {
    med: '<circle class="tc-med" cx="6" cy="6" r="5"/>',
    supplement: '<rect class="tc-supplement" x="2" y="2" width="8" height="8" rx="1"/>',
    tea: '<polygon class="tc-tea" points="6,0.5 11.5,6 6,11.5 0.5,6"/>',
    other: '<polygon class="tc-other" points="6,1 11,10 1,10"/>',
  }[kind];
  return `<svg class="lg" viewBox="0 0 12 12" aria-hidden="true">${shape}</svg>`;
}

// rows: from timeline.js. kinds: which kinds to list in the legend.
// planned: true when the rows carry reminder times. lines: join the doses of each slot (one medicine).
export function timeChartHtml({
  rows, selectedDay = null, todayKey, kinds, planned = false, label, lines = false,
}) {
  const axis = timeAxis(rows);
  const span = axis.to - axis.from;
  const colW = (X1 - X0) / Math.max(1, rows.length);
  const cx = (col) => X0 + (col + 0.5) * colW;
  const y = (minutes) => TOP + ((Math.min(axis.to, Math.max(axis.from, minutes)) - axis.from) / span) * PLOT_H;
  const height = TOP + PLOT_H + BOTTOM;
  const minGap = (MARK / PLOT_H) * span; // minutes: marks closer than this on one day get side lanes

  // Hour grid and labels.
  let grid = '';
  for (let m = axis.from; m <= axis.to; m += axis.step) {
    grid += `<line class="tc-grid" x1="${X0}" x2="${X1}" y1="${y(m).toFixed(1)}" y2="${y(m).toFixed(1)}"/>
      <text class="tc-axis" x="${X0 - 4}" y="${(y(m) + 3).toFixed(1)}" text-anchor="end">${clock(m)}</text>`;
  }

  // Reminder times: a soft band and a dashed line, one per distinct time.
  const plannedTimes = [...new Set(rows.flatMap((r) => r.planned))].sort((a, b) => a - b);
  const guides = plannedTimes.map((m) => `<rect class="tc-band" x="${X0}" y="${y(m - BAND).toFixed(1)}" width="${X1 - X0}" height="${(y(m + BAND) - y(m - BAND)).toFixed(1)}"/>
    <line class="tc-plan" x1="${X0}" x2="${X1}" y1="${y(m).toFixed(1)}" y2="${y(m).toFixed(1)}"/>`).join('');

  // Lines first, so the marks sit on top of them.
  const series = lines ? lineSeries(rows) : { runs: [] };
  const paths = series.runs.filter((run) => run.length > 1).map((run) => {
    const pts = run.map((p) => `${cx(p.col).toFixed(1)},${y(p.item.minutes).toFixed(1)}`).join(' ');
    return `<polyline class="tc-line" points="${pts}"/>`;
  }).join('');

  // One column per day: highlight, tap target, day label and the marks.
  const weekly = rows.length <= 7;
  const body = rows.map((r, col) => {
    const lanes = assignLanes(r.items, minGap);
    const names = r.items.map((it) => `${clock(it.minutes)} ${it.name}`);
    const aria = `${dayFmt.format(r.date)}: ${names.length ? names.join(', ') : t('chart.noEntries')}`;
    const cls = ['tc-col', r.key === selectedDay ? 'sel' : '', r.key === todayKey ? 'is-today' : ''].join(' ');
    const x = X0 + col * colW;
    const wd = dayNames()[(r.date.getDay() + 6) % 7];
    const marks = lanes.items.map((it) => (
      markSvg(it.kind, cx(col) + (it.lane - (lanes.lanes - 1) / 2) * 5, y(it.minutes), `${clock(it.minutes)} · ${it.name} · ${it.detail}`)
    )).join('');
    return `<g class="${cls}" data-day="${r.key}" tabindex="0" role="button" aria-label="${esc(aria)}">
      <rect class="tc-hit" x="${x.toFixed(1)}" y="${TOP - 4}" width="${colW.toFixed(1)}" height="${PLOT_H + BOTTOM + 4}"/>
      <text class="tc-day" x="${cx(col).toFixed(1)}" y="${TOP + PLOT_H + 12}">${r.date.getDate()}</text>
      ${weekly ? `<text class="tc-wd" x="${cx(col).toFixed(1)}" y="${TOP + PLOT_H + 23}">${esc(wd)}</text>` : ''}
      ${marks}
    </g>`;
  }).join('');

  // One series needs no legend box; two or more always get one.
  const keys = kinds.length > 1 ? kinds.map((k) => `<span>${legendIcon(k)}${kindLabel(k)}</span>`) : [];
  if (planned) keys.push(`<span><svg class="lg" viewBox="0 0 12 12" aria-hidden="true"><line class="tc-plan" x1="1" x2="11" y1="6" y2="6"/></svg>${t('chart.planned')}</span>`);
  return `<svg class="tc" viewBox="0 0 ${W} ${height}" role="group" aria-label="${esc(label)}">${grid}${guides}${paths}${body}</svg>
    ${keys.length ? `<div class="cal-legend tc-legend">${keys.join('')}</div>` : ''}`;
}
