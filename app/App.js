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
import { reschedule } from './src/notify';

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
  useRefresh();

  // Reminders are planned again after every change and whenever the app comes to the front.
  useEffect(() => {
    const go = () => reschedule().catch(() => {});
    on('commit', go);
    go();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') go(); });
    return () => sub.remove();
  }, []);

  const m = openId ? state.meds.find((x) => x.id === openId) : null;
  const goTab = useCallback((next) => { setTab(next); setOpenId(null); }, []);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={[s.between, { paddingHorizontal: 16, paddingVertical: 10 }]}>
        {m ? <Btn small kind="ghost" title="←" onPress={() => setOpenId(null)} /> : <Text style={[s.h2, { fontSize: 26 }]}>Dozi</Text>}
        {!m && tab === 'meds' && <Btn small title="+" onPress={() => setForm({ id: null })} />}
      </View>
      <ScrollView contentContainerStyle={s.pad}>
        {tab === 'meds' && (m
          ? <Detail m={m} edit={(id) => setForm({ id })} newBox={() => {}} back={() => setOpenId(null)} />
          : <Meds open={setOpenId} openNewBox={() => {}} />)}
        {tab === 'settings' && <Settings prefs={prefs} setPrefs={setPrefs} open={(id) => { setTab('meds'); setOpenId(id); }} />}
      </ScrollView>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
        {[['meds', 'nav.meds'], ['settings', 'nav.settings']].map(([id, key]) => (
          <Pressable key={id} onPress={() => goTab(id)} style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontWeight: tab === id ? '700' : '400', color: tab === id ? c.brand : c.muted }}>{t(key)}</Text>
          </Pressable>
        ))}
      </View>
      {form && <MedForm id={form.id} onClose={() => setForm(null)} />}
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
