// The calendar tab: a month grid, the box run-out dates, one week with its time chart and entries, and a day card.
import { Pressable, Text, View } from 'react-native';
import { state, showDay, refresh } from '../../../js/state.js';
import {
  kindLabels, buildEntries, groupByDay, dayKinds, monthEntries,
} from '../../../js/history.js';
import {
  dayKey, addDays, startOfWeek, dayFmt, monthFmt, formatTime, dateFmt,
} from '../../../js/dates.js';
import { runOuts, runOutsByDay, daysUntil } from '../../../js/runout.js';
import { t, dayNames } from '../../../js/i18n.js';
import { weekRows, hasMarks } from '../../../js/timeline.js';
import {
  resolveWeek, weekLabel, entriesInWeek, storedWeek, shiftWeek, monthOfWeek,
} from '../../../js/week.js';
import { Btn, Section, useStyles, useTheme } from '../ui';
import { TimeChart } from '../TimeChart';
import { removeIntake, removeExtra } from '../actions';

const KIND_COLOR = (c) => ({ med: c.kindMed, supplement: c.kindSupplement, tea: c.kindTea, other: c.kindOther });

function selectDay(day) {
  if (state.selectedDay === day) state.selectedDay = null;
  else showDay(day);
  refresh();
}

function moveMonth(step) {
  const month = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + step, 1);
  const now = new Date();
  state.calMonth = month;
  state.selectedDay = null;
  const isCurrent = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const isFuture = month > new Date(now.getFullYear(), now.getMonth(), 1);
  state.weekStart = isCurrent || isFuture ? null : storedWeek(startOfWeek(new Date(month.getFullYear(), month.getMonth() + 1, 0)), now);
  refresh();
}

function moveWeek(step) {
  const next = shiftWeek(state.weekStart, step, new Date());
  if (next === undefined) return;
  state.weekStart = next;
  state.selectedDay = null;
  state.calMonth = monthOfWeek(resolveWeek(next).start);
  refresh();
}

function EntryRow({ e }) {
  const s = useStyles();
  const c = useTheme();
  return (
    <View style={[s.card, s.row, { padding: 12, gap: 12, borderLeftWidth: 4, borderLeftColor: KIND_COLOR(c)[e.kind] }]}>
      <Text style={[s.h2, { width: 56 }]}>{formatTime(e.t)}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[s.text, { fontWeight: '600' }]}>{e.name}</Text>
        <Text style={s.sub}>{e.detail}</Text>
      </View>
      <Btn small kind="ghost" title="×" onPress={() => (e.medId ? removeIntake(e.medId, e.t) : removeExtra(e.extraId))} />
    </View>
  );
}

function Grid({ byDay, now, ends }) {
  const s = useStyles();
  const c = useTheme();
  const { calMonth, selectedDay } = state;
  const m = calMonth.getMonth();
  const todayKey = dayKey(now);
  const lastDay = new Date(calMonth.getFullYear(), m + 1, 0);
  const weeks = [];
  for (let w = startOfWeek(calMonth); w <= lastDay; w = addDays(w, 7)) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(w, i);
      const k = dayKey(d);
      const items = byDay.get(k) || [];
      const out = d.getMonth() !== m;
      days.push(
        <Pressable key={k} onPress={() => selectDay(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 6 }} accessibilityLabel={`${dayFmt.format(d)}${items.length ? `, ${t('cal.entries', { n: items.length })}` : ''}`}>
          <View style={{
            width: 38, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
            backgroundColor: k === selectedDay ? c.brand : 'transparent',
            borderWidth: k === todayKey ? 1.5 : 0, borderColor: c.brand,
          }}
          >
            <Text style={{ color: k === selectedDay ? c.onBrand : out ? c.muted : c.text, opacity: out ? 0.5 : 1, fontWeight: k === todayKey ? '700' : '400' }}>{d.getDate()}</Text>
            <View style={{ flexDirection: 'row', gap: 2, height: 6, marginTop: 3 }}>
              {dayKinds(items).map((kind) => <View key={kind} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: k === selectedDay ? c.onBrand : KIND_COLOR(c)[kind] }} />)}
              {ends.has(k) && <View style={{ width: 5, height: 5, backgroundColor: c.danger, transform: [{ rotate: '45deg' }] }} />}
            </View>
          </View>
        </Pressable>,
      );
    }
    weeks.push(<View key={+w} style={s.row}>{days}</View>);
  }
  return (
    <View>
      <View style={s.row}>{dayNames().map((d) => <Text key={d} style={[s.sub, { flex: 1, textAlign: 'center', fontSize: 12 }]}>{d}</Text>)}</View>
      {weeks}
    </View>
  );
}

export function Calendar({ openBackfill }) {
  const s = useStyles();
  const c = useTheme();
  const { calMonth, selectedDay } = state;
  const entries = buildEntries(state.meds, state.extras);
  const byDay = groupByDay(entries);
  const now = new Date();
  const week = resolveWeek(state.weekStart, now);
  const ends = runOutsByDay(state.meds, now);
  const outs = runOuts(state.meds, now);
  const lastDay = outs.reduce((latest, r) => (r.date > latest ? r.date : latest), now);
  const atLastMonth = calMonth.getFullYear() * 12 + calMonth.getMonth() >= lastDay.getFullYear() * 12 + lastDay.getMonth();
  const monthList = monthEntries(entries, calMonth.getFullYear(), calMonth.getMonth());
  const days = new Set(monthList.map((e) => e.key)).size;
  const rows = weekRows(entries, week.start, now);
  const list = entriesInWeek(entries, week.start);
  const dayItems = selectedDay ? (byDay.get(selectedDay) || []).slice().sort((a, b) => a.t - b.t) : [];
  const canBackfill = selectedDay && selectedDay <= dayKey(now) && state.meds.length > 0;

  return (
    <View>
      <Section>
        <View style={s.between}>
          <Btn small kind="ghost" title="‹" onPress={() => moveMonth(-1)} />
          <Text style={s.h2}>{monthFmt.format(calMonth)}</Text>
          <Btn small kind="ghost" title="›" disabled={atLastMonth} onPress={() => moveMonth(1)} />
        </View>
        <View style={{ marginTop: 8 }}><Grid byDay={byDay} now={now} ends={ends} /></View>
        <View style={[s.wrap, { marginTop: 8, gap: 12 }]}>
          {Object.entries(kindLabels()).map(([k, label]) => (
            <View key={k} style={s.row}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: KIND_COLOR(c)[k], marginRight: 5 }} />
              <Text style={[s.sub, { marginTop: 0 }]}>{label}</Text>
            </View>
          ))}
          {ends.size > 0 && (
            <View style={s.row}>
              <View style={{ width: 8, height: 8, backgroundColor: c.danger, transform: [{ rotate: '45deg' }], marginRight: 5 }} />
              <Text style={[s.sub, { marginTop: 0 }]}>{t('cal.runsOutLegend')}</Text>
            </View>
          )}
        </View>
        <Text style={[s.sub, { marginTop: 8 }]}>{monthList.length ? t('cal.summary', { n: monthList.length, d: days }).replace(/<\/?b>/g, '') : t('cal.monthEmpty')}</Text>
      </Section>

      {outs.length > 0 && (
        <Section>
          <Text style={s.h2}>{t('cal.runsOutTitle')}</Text>
          {outs.map(({ med, date }) => {
            const n = daysUntil(date, now);
            return (
              <View key={med.id} style={[s.between, { marginTop: 8 }]}>
                <Text style={[s.text, { fontWeight: '600', flex: 1 }]}>{med.name}</Text>
                <Text style={s.sub}>{`${dateFmt.format(date)} · ${n === 0 ? t('cal.runsOutToday') : t('cal.runsOutIn', { n })}`}</Text>
              </View>
            );
          })}
        </Section>
      )}

      <View style={[s.between, { marginBottom: 8 }]}>
        <Btn small kind="ghost" title="‹" onPress={() => moveWeek(-1)} />
        <Text style={s.h2}>{`${week.isCurrent ? t('cal.thisWeek') : t('cal.week')} · ${weekLabel(week.start)}`}</Text>
        <Btn small kind="ghost" title="›" disabled={week.isCurrent} onPress={() => moveWeek(1)} />
      </View>

      <Section>
        <Text style={s.h2}>{t('cal.chartTitle')}</Text>
        <Text style={s.sub}>{t('cal.chartHelp')}</Text>
        {hasMarks(rows)
          ? <View style={{ marginTop: 8 }}><TimeChart rows={rows} selectedDay={selectedDay} todayKey={dayKey(now)} onDay={selectDay} /></View>
          : <Text style={[s.sub, { marginTop: 8 }]}>{t('cal.chartEmpty')}</Text>}
      </Section>

      {selectedDay ? (
        <View style={[s.card, { borderColor: c.brand }]}>
          <View style={s.between}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.brand, fontWeight: '700', fontSize: 12 }}>{t('cal.selectedDay').toUpperCase()}</Text>
              <Text style={s.h2}>{dayFmt.format(new Date(`${selectedDay}T12:00:00`))}</Text>
            </View>
            <Btn small kind="ghost" title={t('cal.backToWeek')} onPress={() => selectDay(selectedDay)} />
          </View>
          {ends.has(selectedDay) && <Text style={[s.sub, { marginTop: 6 }]}>{t('cal.runsOutAria', { names: ends.get(selectedDay).join(', ') })}</Text>}
          <View style={{ marginTop: 10 }}>
            {dayItems.length ? dayItems.map((e) => <EntryRow key={`${e.medId || e.extraId}${e.t}`} e={e} />) : <Text style={s.sub}>{t('cal.dayEmpty')}</Text>}
          </View>
          {canBackfill && <Btn small kind="ghost" title={t('cal.addDose')} onPress={() => openBackfill(selectedDay)} />}
        </View>
      ) : (
        <View>
          {list.length === 0 && <Text style={s.sub}>{entries.length ? t('cal.weekEmpty') : t('cal.noEntries')}</Text>}
          {list.map((e, i) => (
            <View key={`${e.medId || e.extraId}${e.t}`}>
              {(i === 0 || list[i - 1].key !== e.key) && <Text style={[s.h2, { marginTop: 8, marginBottom: 6, fontSize: 15 }]}>{dayFmt.format(new Date(e.t))}</Text>}
              <EntryRow e={e} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
