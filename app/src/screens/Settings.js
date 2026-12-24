// Look, language, reminders and the data. No account and no server: reminders are the phone's own notifications.
import { useEffect, useState } from 'react';
import { Alert, Linking, Switch, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { state, commit } from '../../../js/state.js';
import { normalizeMed } from '../../../js/store.js';
import { t } from '../../../js/i18n.js';
import { THEMES, ACCENTS, LANGUAGES } from '../../../js/prefs.js';
import { Btn, Section, useStyles, useTheme } from '../ui';
import { permissionState, askPermission, reschedule } from '../notify';
import { setShelved, confirmAction } from '../actions';
import {
  availableProviders, cloudStatus, onCloudChange, signIn, signOut, deleteAccount,
} from '../cloud';

export function Settings({ prefs, setPrefs, open }) {
  const s = useStyles();
  const c = useTheme();
  const [perm, setPerm] = useState(null);
  useEffect(() => { permissionState().then(setPerm).catch(() => setPerm({ granted: false, canAskAgain: true })); }, []);
  const [cloud, setCloud] = useState(cloudStatus());
  const [signIns, setSignIns] = useState([]);
  useEffect(() => onCloudChange(() => setCloud({ ...cloudStatus() })), []);
  useEffect(() => { availableProviders().then(setSignIns).catch(() => setSignIns([])); }, []);
  const shelved = state.meds.filter((m) => m.shelved);

  const choose = (patch) => setPrefs({ ...prefs, ...patch });
  async function turnOn() {
    if (perm && !perm.canAskAgain && !perm.granted) { Linking.openSettings(); return; }
    const ok = await askPermission();
    setPerm({ granted: ok, canAskAgain: ok });
    if (ok) reschedule();
  }

  // The same file the web app downloads, so a backup moves in either direction.
  async function exportData() {
    const data = { app: 'dozi', exportedAt: new Date().toISOString(), meds: state.meds, extras: state.extras };
    const file = new File(Paths.cache, `dozi-yedek-${new Date().toISOString().slice(0, 10)}.json`);
    file.create({ overwrite: true });
    file.write(JSON.stringify(data, null, 2));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
  }
  async function importData() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.length) return;
    let data;
    try {
      data = JSON.parse(await new File(res.assets[0].uri).text());
    } catch { data = null; }
    if (!data || !Array.isArray(data.meds)) { Alert.alert('', t('app.importBad')); return; }
    if (!(await confirmAction(t('app.importConfirm')))) return;
    state.meds = data.meds.filter((m) => m && typeof m.name === 'string').map(normalizeMed);
    state.extras = Array.isArray(data.extras) ? data.extras.filter((x) => x && typeof x.name === 'string') : [];
    commit();
    Alert.alert('', t('app.importOk'));
  }

  async function doSignIn(id) {
    try { await signIn(id); } catch { Alert.alert('', t('app.signInFailed')); }
  }
  async function doDelete() {
    if (!(await confirmAction(t('app.deleteAccountConfirm')))) return;
    try { await deleteAccount(); Alert.alert('', t('app.deleteAccountDone')); } catch { Alert.alert('', t('app.signInFailed')); }
  }

  return (
    <View>
      <Section>
        <Text style={s.h2}>{t('app.account')}</Text>
        {cloud.user ? (
          <View>
            <Text style={[s.text, { marginTop: 8 }]}>{`☁ ${cloud.user.email || t('cloud.signedIn')} · ${t(cloud.status || 'cloud.backingUp')}`}</Text>
            <View style={[s.wrap, { marginTop: 12 }]}>
              <Btn small kind="ghost" title={t('cloud.signOut')} onPress={() => signOut().catch(() => {})} />
              <Btn small kind="danger" title={t('app.deleteAccount')} onPress={doDelete} />
            </View>
          </View>
        ) : (
          <View>
            <Text style={s.sub}>{signIns.length ? t('app.accountNote') : t('app.signInNone')}</Text>
            <View style={[s.wrap, { marginTop: 12 }]}>
              {signIns.includes('apple') && <Btn small title={t('app.signInApple')} onPress={() => doSignIn('apple')} />}
              {signIns.includes('google') && <Btn small title={t('app.signInGoogle')} onPress={() => doSignIn('google')} />}
            </View>
            {!!cloud.status && <Text style={[s.sub, { marginTop: 8 }]}>{t(cloud.status)}</Text>}
          </View>
        )}
      </Section>

      <Section>
        <Text style={s.h2}>{t('settings.look')}</Text>
        <Text style={s.label}>{t('settings.theme')}</Text>
        <View style={s.wrap}>
          {THEMES.map((o) => <Btn key={o.id} small kind={prefs.theme === o.id ? 'primary' : 'ghost'} title={t(`theme.${o.id}`)} onPress={() => choose({ theme: o.id })} />)}
        </View>
        <Text style={s.label}>{t('settings.color')}</Text>
        <View style={s.wrap}>
          {ACCENTS.map((a) => (
            <Btn key={a.id} small kind={prefs.accent === a.id ? 'primary' : 'ghost'} title={t(`accent.${a.id}`)} onPress={() => choose({ accent: a.id })} />
          ))}
        </View>
        <Text style={s.label}>{t('settings.language')}</Text>
        <View style={s.wrap}>
          {LANGUAGES.map((o) => <Btn key={o.id} small kind={prefs.lang === o.id ? 'primary' : 'ghost'} title={o.label || t('lang.system')} onPress={() => choose({ lang: o.id })} />)}
        </View>
      </Section>

      <Section>
        <Text style={s.h2}>{t('settings.notifications')}</Text>
        <Text style={s.sub}>{t('app.notifNote')}</Text>
        <View style={[s.between, { marginTop: 14 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={s.text}>{t('settings.nag')}</Text>
            <Text style={s.sub}>{t('settings.nagNote')}</Text>
          </View>
          <Switch value={prefs.nag} onValueChange={(nag) => { choose({ nag }); }} trackColor={{ true: c.brand }} />
        </View>
        {perm && (
          <View style={{ marginTop: 12 }}>
            {perm.granted
              ? <Text style={{ color: c.brand, fontWeight: '600' }}>{t('app.notifOn')}</Text>
              : <Btn small title={perm.canAskAgain ? t('app.notifTurnOn') : t('app.notifOpenSettings')} onPress={turnOn} />}
          </View>
        )}
      </Section>

      <Section>
        <Text style={s.h2}>{t('settings.shelf')}</Text>
        {shelved.length === 0 && <Text style={s.sub}>{t('settings.shelfEmpty')}</Text>}
        {shelved.map((m) => (
          <View key={m.id} style={[s.between, { marginTop: 10 }]}>
            <Text style={[s.text, { flex: 1 }]} onPress={() => open(m.id)}>{m.name}</Text>
            <Btn small kind="ghost" title={t('detail.unshelve')} onPress={() => setShelved(m.id, false)} />
          </View>
        ))}
      </Section>

      <Section>
        <Text style={s.h2}>{t('settings.data')}</Text>
        <Text style={s.sub}>{t('settings.dataNote')}</Text>
        <View style={[s.wrap, { marginTop: 12 }]}>
          <Btn small kind="ghost" title={t('app.export')} onPress={exportData} />
          <Btn small kind="ghost" title={t('app.import')} onPress={importData} />
        </View>
      </Section>

      <Text style={[s.sub, { textAlign: 'center', marginTop: 8 }]}>{t('app.disclaimer')}</Text>
    </View>
  );
}
