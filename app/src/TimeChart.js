// The "what time did I take it" line chart for the phone. The same drawing rules as js/views/timeChart.js of the
// web app (columns = days, time of day down the side, lines joining the doses of one dose slot), drawn with
// react-native-svg. The numbers come from js/timeline.js, shared with the web app.
import Svg, {
  Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText,
} from 'react-native-svg';
import { dayNames } from '../../js/i18n.js';
import { assignLanes, timeAxis, lineSeries } from '../../js/timeline.js';
import { useTheme } from './ui';

const W = 284;
const X0 = 32;
const X1 = 280;
const TOP = 10;
const PLOT_H = 190;
const BOTTOM = 26;
const MARK = 12;
const BAND = 60;

const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function Mark({ kind, x, y }) {
  const c = useTheme();
  const fill = { med: c.kindMed, supplement: c.kindSupplement, tea: c.kindTea, other: c.kindOther }[kind] || c.kindMed;
  const stroke = { stroke: c.card, strokeWidth: 2, paintOrder: 'stroke' };
  if (kind === 'supplement') return <Rect x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1} fill={fill} {...stroke} />;
  if (kind === 'tea') return <Polygon points={`${x},${y - 6.5} ${x + 6.5},${y} ${x},${y + 6.5} ${x - 6.5},${y}`} fill={fill} {...stroke} />;
  if (kind === 'other') return <Polygon points={`${x},${y - 6} ${x + 6},${y + 5} ${x - 6},${y + 5}`} fill={fill} {...stroke} />;
  return <Circle cx={x} cy={y} r={5} fill={fill} {...stroke} />;
}

// rows: from js/timeline.js. lines: join the doses of each slot (one medicine). onDay(key): a column was tapped.
export function TimeChart({
  rows, selectedDay = null, todayKey, lines = false, onDay,
}) {
  const c = useTheme();
  const axis = timeAxis(rows);
  const span = axis.to - axis.from;
  const colW = (X1 - X0) / Math.max(1, rows.length);
  const cx = (col) => X0 + (col + 0.5) * colW;
  const y = (m) => TOP + ((Math.min(axis.to, Math.max(axis.from, m)) - axis.from) / span) * PLOT_H;
  const height = TOP + PLOT_H + BOTTOM;
  const minGap = (MARK / PLOT_H) * span;
  const weekly = rows.length <= 7;

  const grid = [];
  for (let m = axis.from; m <= axis.to; m += axis.step) {
    grid.push(
      <G key={m}>
        <Line x1={X0} x2={X1} y1={y(m)} y2={y(m)} stroke={c.line} strokeWidth={1} />
        <SvgText x={X0 - 4} y={y(m) + 3} fontSize={9} fill={c.muted} textAnchor="end">{clock(m)}</SvgText>
      </G>,
    );
  }
  const planned = [...new Set(rows.flatMap((r) => r.planned))].sort((a, b) => a - b);
  const series = lines ? lineSeries(rows) : { runs: [] };

  return (
    <Svg width="100%" viewBox={`0 0 ${W} ${height}`} style={{ aspectRatio: W / height }}>
      {grid}
      {planned.map((m) => (
        <G key={`p${m}`}>
          <Rect x={X0} y={y(m - BAND)} width={X1 - X0} height={y(m + BAND) - y(m - BAND)} fill={c.brand} opacity={0.1} />
          <Line x1={X0} x2={X1} y1={y(m)} y2={y(m)} stroke={c.muted} strokeWidth={1} strokeDasharray="3 3" opacity={0.8} />
        </G>
      ))}
      {series.runs.filter((run) => run.length > 1).map((run, i) => (
        <Polyline
          key={i}
          points={run.map((p) => `${cx(p.col)},${y(p.item.minutes)}`).join(' ')}
          fill="none"
          stroke={c.kindMed}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={0.7}
        />
      ))}
      {rows.map((r, col) => {
        const laid = assignLanes(r.items, minGap);
        const x = X0 + col * colW;
        const today = r.key === todayKey;
        return (
          <G key={r.key} onPress={() => onDay && onDay(r.key)}>
            <Rect x={x} y={TOP - 4} width={colW} height={PLOT_H + BOTTOM + 4} fill={r.key === selectedDay ? c.brand : 'transparent'} opacity={r.key === selectedDay ? 0.16 : 1} />
            <SvgText x={cx(col)} y={TOP + PLOT_H + 12} fontSize={10} fill={today ? c.text : c.muted} fontWeight={today ? '700' : '400'} textAnchor="middle">{r.date.getDate()}</SvgText>
            {weekly && <SvgText x={cx(col)} y={TOP + PLOT_H + 23} fontSize={8} fill={c.muted} textAnchor="middle">{dayNames()[(r.date.getDay() + 6) % 7]}</SvgText>}
            {laid.items.map((it, i) => <Mark key={i} kind={it.kind} x={cx(col) + (it.lane - (laid.lanes - 1) / 2) * 5} y={y(it.minutes)} />)}
          </G>
        );
      })}
    </Svg>
  );
}
