// One medicine: how much is left, taking a dose, today's doses and the pills of the box.
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  QUARTERS, totalQ, remainingQ, daysLeft, takenTodayQ, formatPills, cellQuarters,
} from '../../../js/store.js';
import { t, pillsText, pillUnit } from '../../../js/i18n.js';
import { dayComplete, resolveTakeTime } from '../../../js/reminders.js';
import { formatTime, dateFmt } from '../../../js/dates.js';
import { runOutDate } from '../../../js/runout.js';
import { buildEntries } from '../../../js/history.js';
import { lastDaysRows, hasMarks } from '../../../js/timeline.js';
import { dayKey } from '../../../js/dates.js';
import { TimeChart } from '../TimeChart';
import { Btn, Section, useStyles, useTheme } from '../ui';
import {
  take, undo, removeIntake, deleteMed, setShelved,
} from '../actions';

// One pill: a circle whose remaining share is drawn as a filled pie that starts at 12 o'clock and runs clockwise.
function Pill({ usedQ, size = 24 }) {
  const c = useTheme();
  const left = QUARTERS - usedQ;
  if (left === QUARTERS || left === 0) {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Circle cx="10" cy="10" r="8.5" fill={left ? c.pill : c.pillEmpty} />
      </Svg>
    );
  }
  const angle = (left / QUARTERS) * Math.PI * 2;
  const x = 10 + 8.5 * Math.sin(angle);
  const y = 10 - 8.5 * Math.cos(angle);
  const large = left > QUARTERS / 2 ? 1 : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Circle cx="10" cy="10" r="8.5" fill={c.pillEmpty} />
      <Path d={`M10 10 L10 1.5 A8.5 8.5 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`} fill={c.pill} />
    </Svg>
  );
}

// The pills of the box, blister by blister.
function Blisters({ m }) {
  const s = useStyles();
  const blisters = [];
  for (let b = 0; b < m.blisters; b++) {
    let left = 0;
    const row = [];
    for (let p = 0; p < m.perBlister; p++) {
      const used = cellQuarters(m, b * m.perBlister + p);
      left += QUARTERS - used;
      row.push(<Pill key={p} usedQ={used} />);
    }
    blisters.push(
      <View key={b} style={{ marginBottom: 12 }}>
        <View style={s.between}>
          <Text style={s.sub}>{t('pills.blister', { b: b + 1 })}</Text>
          <Text style={s.sub}>{t('pills.left', { left: formatPills(Math.max(0, left)) })}</Text>
        </View>
        <View style={[s.wrap, { gap: 4, marginTop: 6 }]}>{row}</View>
      </View>,
    );
  }
  return <View>{blisters}</View>;
}

export function Detail({ m, edit, newBox, back, backfill }) {
  const s = useStyles();
  const c = useTheme();
  const [time, setTime] = useState('');
  const perDayQ = m.dose * m.perDay;
  const todayQ = takenTodayQ(m);
  const finished = remainingQ(m) === 0;
  const end = runOutDate(m);
  const today = m.log.filter((e) => e.t >= new Date().setHours(0, 0, 0, 0)).sort((a, b) => a.t - b.t);
  const at = () => resolveTakeTime(/^\d{2}:\d{2}$/.test(time) ? time : '');
  const done = dayComplete(m);
  const chartRows = lastDaysRows(buildEntries([m], []), 14, new Date(), m.times);

  return (
    <View>
      <Section>
        <Text style={[s.h2, { fontSize: 22 }]}>{m.name}</Text>
        <Text style={{ color: c.text, fontSize: 34, fontWeight: '700', marginTop: 6 }}>
          {formatPills(remainingQ(m))}
          <Text style={[s.sub, { fontSize: 16, fontWeight: '400' }]}>{` / ${pillsText(totalQ(m))}`}</Text>
        </Text>
        <Text style={s.sub}>
          {`${t('detail.daily', { amount: pillsText(perDayQ) })} · ${t('list.daysLeft', { n: daysLeft(m) })}${end ? ` (${dateFmt.format(end)})` : ''}${m.boxes.length ? ` · ${t('detail.boxNo', { n: m.boxes.length + 1 })}` : ''}`}
        </Text>
        <Text style={{ color: done ? c.brand : c.text, fontWeight: '600', marginTop: 8 }}>
          {t('detail.today', { a: formatPills(todayQ), b: formatPills(perDayQ), unit: pillUnit(perDayQ) })}
        </Text>
        {m.times.length > 0 && <Text style={s.sub}>{t('detail.reminder', { times: m.times.join(', '), note: '' })}</Text>}
      </Section>

      {m.shelved && (
        <Section>
          <Text style={s.text}>{t('detail.shelvedBold') + t('detail.shelvedRest')}</Text>
          <View style={{ marginTop: 10 }}><Btn small title={t('detail.unshelve')} onPress={() => setShelved(m.id, false)} /></View>
        </Section>
      )}

      {finished && !m.shelved && (
        <Section>
          <Text style={s.text}>{t('detail.boxFinishedBold') + t('detail.boxFinishedRest')}</Text>
          <View style={{ marginTop: 10 }}><Btn small title={t('detail.switchBox')} onPress={() => newBox(m.id)} /></View>
        </Section>
      )}

      <Section>
        <Text style={s.label}>{t('detail.takeTime')}</Text>
        <TextInput
          value={time}
          onChangeText={setTime}
          placeholder="HH:MM"
          placeholderTextColor={c.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          style={s.input}
        />
        <View style={{ marginTop: 12 }}>
          <Btn title={t('detail.take', { amount: pillsText(m.dose) })} disabled={finished} onPress={() => take(m, m.dose, at())} />
        </View>
        <View style={[s.wrap, { marginTop: 8 }]}>
          {[1, 2, 4].map((q) => (
            <Btn key={q} small kind="ghost" disabled={finished} title={formatPills(q)} onPress={() => take(m, q, at())} />
          ))}
          <Btn small kind="ghost" disabled={!m.log.length} title={t('detail.undo')} onPress={() => undo(m)} />
        </View>
        <View style={{ marginTop: 8 }}><Btn small kind="ghost" title={t('detail.backfill')} onPress={() => backfill(m.id)} /></View>
        {today.map((e) => (
          <View key={e.t} style={[s.between, { marginTop: 8 }]}>
            <Text style={s.sub}>{`${formatTime(e.t)} · ${pillsText(e.q)}`}</Text>
            <Btn small kind="ghost" title="×" onPress={() => removeIntake(m.id, e.t)} />
          </View>
        ))}
      </Section>

      <Section><Blisters m={m} /></Section>

      {chartRows && hasMarks(chartRows) && (
        <Section>
          <Text style={s.h2}>{t('detail.chartTitle')}</Text>
          <View style={{ marginTop: 8 }}><TimeChart rows={chartRows} todayKey={dayKey(new Date())} lines /></View>
        </Section>
      )}

      <View style={[s.wrap, { marginTop: 4 }]}>
        <Btn small kind="ghost" title={t('detail.edit')} onPress={() => edit(m.id)} />
        <Btn small kind="ghost" title={t('detail.newBox')} onPress={() => newBox(m.id)} />
        {!m.shelved && <Btn small kind="ghost" title={t('detail.shelve')} onPress={() => setShelved(m.id, true)} />}
        <Btn small kind="danger" title={t('detail.delete')} onPress={async () => { if (await deleteMed(m)) back(); }} />
      </View>
    </View>
  );
}
