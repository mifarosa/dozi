// The app shell: the tabs, the open medicine and the forms. Data and rules come from the web app's modules.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppState, Pressable, ScrollView, Text, useColorScheme, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Localization from 'expo-localization';
import { state, on } from '../js/state.js';
import { setLang } from '../js/lang.js';
import { resolveLang } from '../js/lang.js';
import { t } from '../js/i18n.js';
import { loadPrefs, savePrefs } from '../js/prefs.js';
import { makeTheme } from './src/theme';
import { ThemeContext, useStyles, useTheme, Btn } from './src/ui';
import { Meds } from './src/screens/Meds';
import { Detail } from './src/screens/Detail';
import { MedForm } from './src/screens/MedForm';
import { Settings } from './src/screens/Settings';
import { Calendar } from './src/screens/Calendar';
import {
  Chooser, Backfill, ExtraForm, NewBox,
} from './src/Sheets';
import { reschedule } from './src/notify';
import { startCloud } from './src/cloud';

function useRefresh() {
  const [, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((v) => v + 1);
    on('commit', bump);
    on('refresh', bump);
  }, []);
}

function Shell({ prefs, setPrefs }) {
  const s = useStyles();
  const c = useTheme();
  const [tab, setTab] = useState('meds');
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(null); // { id } | { id: null }
  const [sheet, setSheet] = useState(null); // { kind: 'choose' | 'backfill' | 'extra' | 'newbox', ... }
  useRefresh();

  // Reminders are planned again after every change and whenever the app comes to the front.
  useEffect(() => {
    const go = () => reschedule().catch(() => {});
    on('commit', go);
    go();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') go(); });
    return () => sub.remove();
  }, []);

  // The account and the cloud copy: listens for who is signed in and keeps both sides the same.
  useEffect(() => { startCloud(); }, []);

  // The hourly repeats are planned (or dropped) as soon as the setting changes.
  useEffect(() => { reschedule().catch(() => {}); }, [prefs.nag]);

  const m = openId ? state.meds.find((x) => x.id === openId) : null;
  const goTab = useCallback((next) => { setTab(next); state.view = next === 'meds' ? 'meds' : next; setOpenId(null); }, []);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={[s.between, { paddingHorizontal: 16, paddingVertical: 10 }]}>
        {m ? <Btn small kind="ghost" title="←" onPress={() => setOpenId(null)} /> : <Text style={[s.h2, { fontSize: 26 }]}>Dozi</Text>}
        {!m && tab !== 'settings' && <Btn small title="+" onPress={() => setSheet({ kind: 'choose' })} />}
      </View>
      <ScrollView contentContainerStyle={s.pad}>
        {tab === 'meds' && (m
          ? <Detail m={m} edit={(id) => setForm({ id })} newBox={(id) => setSheet({ kind: 'newbox', id })} backfill={(id) => setSheet({ kind: 'backfill', medId: id })} back={() => setOpenId(null)} />
          : <Meds open={setOpenId} openNewBox={(id) => setSheet({ kind: 'newbox', id })} />)}
        {tab === 'calendar' && <Calendar openBackfill={(date) => setSheet({ kind: 'backfill', date })} />}
        {tab === 'settings' && <Settings prefs={prefs} setPrefs={setPrefs} open={(id) => { setTab('meds'); setOpenId(id); }} />}
      </ScrollView>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        {[['meds', 'nav.meds'], ['calendar', 'nav.calendar'], ['settings', 'nav.settings']].map(([id, key]) => (
          <Pressable key={id} onPress={() => goTab(id)} style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontWeight: tab === id ? '700' : '400', color: tab === id ? c.brand : c.muted }}>{t(key)}</Text>
          </Pressable>
        ))}
      </View>
      {form && <MedForm id={form.id} onClose={() => setForm(null)} />}
      {sheet?.kind === 'choose' && (
        <Chooser
          onClose={() => setSheet(null)}
          onChoose={(id) => {
            if (id === 'med') { setSheet(null); setForm({ id: null }); } else setSheet({ kind: id });
          }}
        />
      )}
      {sheet?.kind === 'backfill' && <Backfill medId={sheet.medId} date={sheet.date} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'extra' && <ExtraForm onClose={() => setSheet(null)} />}
      {sheet?.kind === 'newbox' && <NewBox id={sheet.id} onClose={() => setSheet(null)} />}
    </SafeAreaView>
  );
}

export default function App() {
  const system = useColorScheme();
  const [prefs, setPrefsState] = useState(loadPrefs);
  setLang(resolveLang(prefs.lang, Localization.getLocales()[0]?.languageTag || ''));
  const theme = useMemo(() => makeTheme(prefs.theme, prefs.accent, system === 'dark'), [prefs.theme, prefs.accent, system]);
  const setPrefs = (next) => { savePrefs(next); setPrefsState(next); };
  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <Shell key={prefs.lang} prefs={prefs} setPrefs={setPrefs} />
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}
