// The medicine list: "time to take" banners, the "taken two days in a row?" questions, the new-box questions
// and one card per medicine in use.
import { Text, View, Pressable } from 'react-native';
import { state } from '../../../js/state.js';
import { totalQ, remainingQ, daysLeft } from '../../../js/store.js';
import { t, pillsText } from '../../../js/i18n.js';
import { dueMeds } from '../../../js/reminders.js';
import { learnedAsk } from '../../../js/learned.js';
import { newBoxPrompt, endedLabel } from '../../../js/boxes.js';
import {
  Btn, useStyles, useTheme,
} from '../ui';
import { answerAsk, setShelved, askLater } from '../actions';

export function Meds({ open, openNewBox }) {
  const s = useStyles();
  const c = useTheme();
  const inUse = state.meds.filter((m) => !m.shelved);
  const shelved = state.meds.length - inUse.length;
  return (
    <View>
      {state.meds.map((m) => {
        const prompt = newBoxPrompt(m);
        if (!prompt) return null;
        return (
          <View key={`nb${m.id}`} style={[s.card, { borderColor: c.brand }]}>
            <Text style={s.text}>{t('list.boxEnded', { name: m.name, ended: endedLabel(prompt.daysAgo) })}</Text>
            <View style={[s.wrap, { marginTop: 10 }]}>
              <Btn small title={t('list.yesNewBox')} onPress={() => openNewBox(m.id)} />
              <Btn small kind="ghost" title={t('list.later')} onPress={() => askLater(m.id)} />
              <Btn small kind="ghost" title={t('list.shelve')} onPress={() => setShelved(m.id, true)} />
            </View>
          </View>
        );
      })}
      {state.meds.map((m) => {
        const ask = learnedAsk(m);
        if (!ask) return null;
        return (
          <View key={`ask${m.id}`} style={[s.card, { borderColor: c.brand }]}>
            <Text style={s.text}>{t('ask.text', { name: m.name })}</Text>
            <View style={[s.wrap, { marginTop: 10 }]}>
              <Btn small title={t('ask.take')} onPress={() => answerAsk('take', m.id)} />
              <Btn small kind="ghost" title={t('ask.no')} onPress={() => answerAsk('no', m.id)} />
              <Btn small kind="ghost" title={t('ask.sched', { time: ask.time })} onPress={() => answerAsk('sched', m.id)} />
            </View>
          </View>
        );
      })}
      {dueMeds(state.meds).map((m) => (
        <Pressable key={`due${m.id}`} onPress={() => open(m.id)} style={{ backgroundColor: c.brand, borderRadius: 14, padding: 14, marginBottom: 12 }}>
          <Text style={{ color: c.onBrand, fontWeight: '600' }}>{`${t('list.due')} ${m.name} · ${pillsText(m.dose)}`}</Text>
        </Pressable>
      ))}
      {!state.meds.length && (
        <View style={s.card}>
          <Text style={s.h2}>{t('list.emptyTitle')}</Text>
          <Text style={s.sub}>{t('list.emptyBody', { plus: '+' })}</Text>
        </View>
      )}
      {inUse.map((m) => {
        const pct = Math.round((remainingQ(m) / totalQ(m)) * 100);
        return (
          <Pressable key={m.id} onPress={() => open(m.id)} style={s.card}>
            <View style={s.between}>
              <Text style={[s.h2, { flex: 1 }]}>{m.name}</Text>
              <Text style={s.sub}>{pillsText(remainingQ(m))}</Text>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: c.pillEmpty, marginTop: 10, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: 8, backgroundColor: c.pill }} />
            </View>
            <Text style={s.sub}>{remainingQ(m) === 0 ? t('list.boxFinished') : t('list.daysLeft', { n: daysLeft(m) })}</Text>
          </Pressable>
        );
      })}
      {shelved > 0 && <Text style={[s.sub, { textAlign: 'center', marginTop: 8 }]}>{t('list.shelfLink', { n: shelved })}</Text>}
    </View>
  );
}
