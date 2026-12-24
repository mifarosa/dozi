// New / edit medicine. The same fields and rules as the web app's dialog (js/ui/medForm.js).
import { useState } from 'react';
import {
  Modal, ScrollView, Text, TextInput, View, Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { state, findMed, commit } from '../../../js/state.js';
import {
  QUARTERS, newId, totalQ, consumedQ, startQuarters,
} from '../../../js/store.js';
import { parseTimes } from '../../../js/reminders.js';
import { t } from '../../../js/i18n.js';
import { Btn, useStyles, useTheme } from '../ui';

const MAX_TIMES = 6;
const PARTS = [0, 3, 2, 1];

// Where the person left off, from the pill in use right now.
function positionOf(m) {
  const used = consumedQ(m);
  const pillIndex = Math.min(Math.floor(used / QUARTERS), totalQ(m) / QUARTERS - 1);
  const partUsed = used - pillIndex * QUARTERS;
  return {
    curBlister: Math.floor(pillIndex / m.perBlister) + 1,
    curPill: (pillIndex % m.perBlister) + 1,
    curPart: partUsed === 0 ? 0 : QUARTERS - partUsed,
  };
}

function Field({ label, children }) {
  const s = useStyles();
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      {children}
    </View>
  );
}

export function MedForm({ id, onClose }) {
  const s = useStyles();
  const c = useTheme();
  const m = id ? findMed(id) : null;
  const pos = m ? positionOf(m) : { curBlister: 1, curPill: 1, curPart: 0 };
  const [name, setName] = useState(m ? m.name : '');
  const [blisters, setBlisters] = useState(String(m ? m.blisters : 3));
  const [perBlister, setPerBlister] = useState(String(m ? m.perBlister : 10));
  const [curBlister, setCurBlister] = useState(String(pos.curBlister));
  const [curPill, setCurPill] = useState(String(pos.curPill));
  const [curPart, setCurPart] = useState(pos.curPart);
  const [dose, setDose] = useState(m ? m.dose : 4);
  const [perDay, setPerDay] = useState(String(m ? m.perDay : 1));
  const [times, setTimes] = useState(m ? [...m.times] : []);
  const [error, setError] = useState('');

  const doses = [[1, '¼'], [2, '½'], [3, '¾'], [4, '1'], [8, '2'], [12, '3']];

  function submit() {
    const fields = {
      name: name.trim(),
      blisters: Number(blisters),
      perBlister: Number(perBlister),
      dose,
      perDay: Number(perDay),
      times: parseTimes(times),
    };
    if (!fields.name || !(fields.blisters >= 1) || !(fields.perBlister >= 1) || !(fields.perDay >= 1)) { setError(t('form.positionError')); return; }
    if (Number(curBlister) > fields.blisters || Number(curPill) > fields.perBlister || Number(curBlister) < 1 || Number(curPill) < 1) {
      setError(t('form.positionError'));
      return;
    }
    // The form describes the current position, so it becomes the new baseline from now on.
    const startQ = startQuarters(Number(curBlister), Number(curPill), curPart, fields.perBlister);
    if (!m) {
      state.meds.push({
        id: newId(), ...fields, startQ, log: [], fired: {}, boxStart: 0, boxes: [], shelved: false,
      });
    } else {
      const changed = startQ !== consumedQ(m);
      Object.assign(m, fields, { startQ: changed ? startQ : m.startQ, boxStart: changed ? Date.now() : m.boxStart });
    }
    commit();
    onClose();
  }

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.screen}>
        <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
          <Text style={[s.h2, { fontSize: 22 }]}>{m ? t('form.edit') : t('form.new')}</Text>
          <Field label={t('form.name')}>
            <TextInput value={name} onChangeText={setName} placeholder={t('form.name.placeholder')} placeholderTextColor={c.muted} style={s.input} maxLength={60} />
          </Field>
          <Field label={t('form.blisters')}>
            <TextInput value={blisters} onChangeText={setBlisters} keyboardType="number-pad" style={s.input} />
          </Field>
          <Field label={t('form.perBlister')}>
            <TextInput value={perBlister} onChangeText={setPerBlister} keyboardType="number-pad" style={s.input} />
          </Field>
          <Text style={[s.h2, { marginTop: 18 }]}>{t('form.position')}</Text>
          <Field label={t('form.curBlister')}>
            <TextInput value={curBlister} onChangeText={setCurBlister} keyboardType="number-pad" style={s.input} />
          </Field>
          <Field label={t('form.curPill')}>
            <TextInput value={curPill} onChangeText={setCurPill} keyboardType="number-pad" style={s.input} />
          </Field>
          <Field label={t('form.curPart')}>
            <View style={s.wrap}>
              {PARTS.map((p) => <Btn key={p} small kind={curPart === p ? 'primary' : 'ghost'} title={t(`form.part.${p}`)} onPress={() => setCurPart(p)} />)}
            </View>
          </Field>
          <Field label={t('form.dose')}>
            <View style={s.wrap}>
              {doses.map(([q, label]) => <Btn key={q} small kind={dose === q ? 'primary' : 'ghost'} title={label} onPress={() => setDose(q)} />)}
            </View>
          </Field>
          <Field label={t('form.perDay')}>
            <TextInput value={perDay} onChangeText={setPerDay} keyboardType="number-pad" style={s.input} />
          </Field>
          <Field label={t('form.times')}>
            {times.map((tm, i) => (
              <View key={i} style={[s.row, { marginBottom: 8, gap: 8 }]}>
                <TextInput
                  value={tm}
                  onChangeText={(v) => setTimes(times.map((x, j) => (j === i ? v : x)))}
                  placeholder="08:00"
                  placeholderTextColor={c.muted}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  style={[s.input, { flex: 1 }]}
                />
                <Pressable onPress={() => setTimes(times.filter((_, j) => j !== i))} accessibilityLabel={t('form.removeTime')}>
                  <Text style={{ color: c.muted, fontSize: 28, paddingHorizontal: 8 }}>×</Text>
                </Pressable>
              </View>
            ))}
            {times.length < MAX_TIMES && <Btn small kind="ghost" title={t('form.addTime')} onPress={() => setTimes([...times, ''])} />}
          </Field>
          {!!error && <Text style={{ color: c.danger, marginTop: 12 }}>{error}</Text>}
          <View style={[s.row, { gap: 10, marginTop: 20 }]}>
            <Btn kind="ghost" title={t('cancel')} onPress={onClose} style={{ flex: 1 }} />
            <Btn title={t('save')} onPress={submit} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
