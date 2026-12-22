// The forms that open over the screens: the "+" chooser, a forgotten dose, a drink or vitamin, and a new box.
import { useState } from 'react';
import {
  Modal, Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { state, findMed, commit, showDay } from '../../js/state.js';
import { remainingQ, newId } from '../../js/store.js';
import { t, pillsText } from '../../js/i18n.js';
import { dayKey, startOfDay, addDays, hhmm, dateFmt } from '../../js/dates.js';
import { backfillEntry, newBoxPrompt, endedLabel, startNewBox } from '../../js/boxes.js';
import { resolveTakeTime } from '../../js/reminders.js';
import {
  isExtraKind, kindLabel, resolveExtraTime, suggestionChips, recentExtras,
} from '../../js/history.js';
import { Btn, useStyles, useTheme } from './ui';

export function Sheet({ title, onClose, children }) {
  const s = useStyles();
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.screen}>
        <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
          <Text style={[s.h2, { fontSize: 22, marginBottom: 4 }]}>{title}</Text>
          {children}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// The last days as chips; value is 'YYYY-MM-DD'.
function DayChips({ value, onChange, days = 10 }) {
  const s = useStyles();
  const today = startOfDay(new Date());
  const chips = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    const key = dayKey(d);
    const label = i === 0 ? t('app.today') : i === 1 ? t('app.yesterday') : dateFmt.format(d);
    chips.push(<Btn key={key} small kind={value === key ? 'primary' : 'ghost'} title={label} onPress={() => onChange(key)} />);
  }
  return <View style={s.wrap}>{chips}</View>;
}

function TimeInput({ value, onChange }) {
  const s = useStyles();
  const c = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="HH:MM"
      placeholderTextColor={c.muted}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      style={s.input}
    />
  );
}

function Buttons({ onCancel, onOk, okTitle }) {
  const s = useStyles();
  return (
    <View style={[s.row, { gap: 10, marginTop: 20 }]}>
      <Btn kind="ghost" title={t('cancel')} onPress={onCancel} style={{ flex: 1 }} />
      <Btn title={okTitle || t('save')} onPress={onOk} style={{ flex: 1 }} />
    </View>
  );
}

// "+": a regular medicine, a forgotten dose or a one-off entry.
export function Chooser({ onClose, onChoose }) {
  const s = useStyles();
  const options = [['med', 'choose.med', 'choose.med.sub'], ['backfill', 'choose.backfill', 'choose.backfill.sub'], ['extra', 'choose.extra', 'choose.extra.sub']]
    .filter(([id]) => id !== 'backfill' || state.meds.length > 0);
  return (
    <Sheet title={t('choose.title')} onClose={onClose}>
      {options.map(([id, title, sub]) => (
        <Pressable key={id} onPress={() => onChoose(id)} style={[s.card, { marginTop: 12 }]}>
          <Text style={s.h2}>{t(title)}</Text>
          <Text style={s.sub}>{t(sub)}</Text>
        </Pressable>
      ))}
      <Btn kind="ghost" title={t('cancel')} onPress={onClose} style={{ marginTop: 8 }} />
    </Sheet>
  );
}

// "Add a forgotten dose": the medicine, the day and the time.
export function Backfill({ medId = null, date = null, onClose }) {
  const s = useStyles();
  const c = useTheme();
  const first = findMed(medId) || state.meds[0];
  const [id, setId] = useState(first.id);
  const [day, setDay] = useState(date || dayKey(addDays(startOfDay(new Date()), -1)));
  const [time, setTime] = useState((first.times && first.times[0]) || '08:00');
  const [q, setQ] = useState(first.dose);
  const [error, setError] = useState('');
  const pick = (m) => { setId(m.id); setQ(m.dose); setTime((m.times && m.times[0]) || '08:00'); };

  function submit() {
    const m = findMed(id);
    const entry = m && backfillEntry(m, { date: day, time, q });
    if (!entry) { setError(t('backfill.empty')); return; }
    m.log.push(entry);
    showDay(dayKey(new Date(entry.t)));
    commit();
    onClose();
  }
  return (
    <Sheet title={t('backfill.title')} onClose={onClose}>
      <Text style={s.label}>{t('backfill.med')}</Text>
      <View style={s.wrap}>{state.meds.map((m) => <Btn key={m.id} small kind={id === m.id ? 'primary' : 'ghost'} title={m.name} onPress={() => pick(m)} />)}</View>
      <Text style={s.label}>{t('day')}</Text>
      <DayChips value={day} onChange={setDay} days={14} />
      <Text style={s.label}>{t('time')}</Text>
      <TimeInput value={time} onChange={setTime} />
      <Text style={s.label}>{t('backfill.amount')}</Text>
      <View style={s.wrap}>
        {[[1, '¼'], [2, '½'], [4, '1'], [8, '2']].map(([v, label]) => <Btn key={v} small kind={q === v ? 'primary' : 'ghost'} title={label} onPress={() => setQ(v)} />)}
      </View>
      {!!error && <Text style={{ color: c.danger, marginTop: 12 }}>{error}</Text>}
      <Buttons onCancel={onClose} onOk={submit} okTitle={t('backfill.add')} />
    </Sheet>
  );
}

// "What did you drink": a vitamin, a herbal tea or something else, at a day and time.
export function ExtraForm({ onClose }) {
  const s = useStyles();
  const c = useTheme();
  const now = new Date();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('supplement');
  const [day, setDay] = useState(state.view === 'calendar' && state.selectedDay ? state.selectedDay : dayKey(now));
  const [time, setTime] = useState(hhmm(now));
  const chips = suggestionChips(state.extras);

  function typed(v) {
    setName(v);
    const known = recentExtras(state.extras, 100).find((r) => r.name.toLowerCase() === v.trim().toLowerCase());
    if (known) setKind(known.kind);
  }
  function submit() {
    if (!name.trim()) return;
    state.extras.push({ id: newId(), name: name.trim(), kind: isExtraKind(kind) ? kind : 'other', t: resolveExtraTime(day, time) });
    commit();
    onClose();
  }
  return (
    <Sheet title={t('extra.title')} onClose={onClose}>
      <Text style={s.label}>{t('extra.name')}</Text>
      <TextInput value={name} onChangeText={typed} placeholder={t('extra.placeholder')} placeholderTextColor={c.muted} style={s.input} maxLength={60} />
      <View style={[s.wrap, { marginTop: 10 }]}>
        {chips.map((ch) => <Btn key={ch.name} small kind="ghost" title={ch.name} onPress={() => { setName(ch.name); setKind(ch.kind); }} />)}
      </View>
      <Text style={s.label}>{t('extra.kind')}</Text>
      <View style={s.wrap}>
        {['supplement', 'tea', 'other'].map((k) => <Btn key={k} small kind={kind === k ? 'primary' : 'ghost'} title={kindLabel(k)} onPress={() => setKind(k)} />)}
      </View>
      <Text style={s.label}>{t('day')}</Text>
      <DayChips value={day} onChange={setDay} days={14} />
      <Text style={s.label}>{t('time')}</Text>
      <TimeInput value={time} onChange={setTime} />
      <Buttons onCancel={onClose} onOk={submit} />
    </Sheet>
  );
}

// "New box": switch a medicine to a fresh box, optionally recording the dose taken today.
export function NewBox({ id, onClose }) {
  const s = useStyles();
  const c = useTheme();
  const m = findMed(id);
  const prompt = m && newBoxPrompt(m);
  const [blisters, setBlisters] = useState(String(m ? m.blisters : 1));
  const [perBlister, setPerBlister] = useState(String(m ? m.perBlister : 10));
  const [took, setTook] = useState(Boolean(prompt));
  const [time, setTime] = useState(hhmm(new Date()));
  const [error, setError] = useState('');
  if (!m) return null;
  const detail = remainingQ(m) > 0
    ? t('newbox.left', { amount: pillsText(remainingQ(m)) })
    : (prompt ? t('newbox.previous', { ended: endedLabel(prompt.daysAgo) }) : '');

  function submit() {
    const b = Number(blisters);
    const p = Number(perBlister);
    if (!(b >= 1) || !(p >= 1)) { setError(t('form.positionError')); return; }
    const doseAt = took ? resolveTakeTime(time) : null;
    Object.assign(m, startNewBox(m, { blisters: b, perBlister: p, firstDoseAt: doseAt }));
    if (doseAt != null) m.log.push({ t: doseAt, q: Math.min(m.dose, remainingQ(m)) });
    commit();
    onClose();
  }
  return (
    <Sheet title={t('newbox.title')} onClose={onClose}>
      <Text style={s.text}><Text style={{ fontWeight: '700' }}>{m.name}</Text>{detail ? ` · ${detail}` : ''}</Text>
      <Text style={s.label}>{t('form.blisters')}</Text>
      <TextInput value={blisters} onChangeText={setBlisters} keyboardType="number-pad" style={s.input} />
      <Text style={s.label}>{t('form.perBlister')}</Text>
      <TextInput value={perBlister} onChangeText={setPerBlister} keyboardType="number-pad" style={s.input} />
      <View style={[s.wrap, { marginTop: 16 }]}>
        <Btn small kind={took ? 'primary' : 'ghost'} title={t('newbox.took', { amount: pillsText(m.dose) })} onPress={() => setTook(!took)} />
      </View>
      {took && (
        <View>
          <Text style={s.label}>{t('time')}</Text>
          <TimeInput value={time} onChange={setTime} />
        </View>
      )}
      {!!error && <Text style={{ color: c.danger, marginTop: 12 }}>{error}</Text>}
      <Buttons onCancel={onClose} onOk={submit} />
    </Sheet>
  );
}
