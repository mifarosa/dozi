// Look, language, reminders and the data. No account and no server: reminders are the phone's own notifications.
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { state } from '../../../js/state.js';
import { t } from '../../../js/i18n.js';
import { THEMES, ACCENTS, LANGUAGES } from '../../../js/prefs.js';
import { Btn, Section, useStyles, useTheme } from '../ui';
import { permissionState, askPermission, reschedule } from '../notify';
import { setShelved } from '../actions';

export function Settings({ prefs, setPrefs, open }) {
  const s = useStyles();
  const c = useTheme();
  const [perm, setPerm] = useState(null);
  useEffect(() => { permissionState().then(setPerm).catch(() => setPerm({ granted: false, canAskAgain: true })); }, []);
  const shelved = state.meds.filter((m) => m.shelved);

  const choose = (patch) => setPrefs({ ...prefs, ...patch });
  async function turnOn() {
    if (perm && !perm.canAskAgain && !perm.granted) { Linking.openSettings(); return; }
    const ok = await askPermission();
    setPerm({ granted: ok, canAskAgain: ok });
    if (ok) reschedule();
  }

  return (
    <View>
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

      <Text style={[s.sub, { textAlign: 'center', marginTop: 8 }]}>{t('app.disclaimer')}</Text>
    </View>
  );
}
