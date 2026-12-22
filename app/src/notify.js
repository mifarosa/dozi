// Reminders as the phone's own scheduled notifications: no server and no internet needed. The next few days
// are scheduled again whenever the data changes or the app comes back to the front. Medicines at the same time
// share one notification (js/notifyText.js, the same wording as the web app and its server).
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { state } from '../../js/state.js';
import { getLang } from '../../js/lang.js';
import { groupReminders, groupMessage } from '../../js/notifyText.js';
import { plan } from '../../js/localPlan.js';
import { loadPrefs } from '../../js/prefs.js';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function permissionState() {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return { granted: status === 'granted', canAskAgain };
}

export async function askPermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Dozi', importance: Notifications.AndroidImportance.HIGH });
  }
  const res = await Notifications.requestPermissionsAsync();
  return res.status === 'granted';
}

export async function reschedule() {
  const { granted } = await permissionState();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!granted) return 0;
  const lang = getLang();
  const slots = plan(state.meds, new Date(), { nag: loadPrefs().nag });
  for (const slot of slots) {
    const [group] = groupReminders(slot.items);
    const { title, body } = groupMessage(lang, group);
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { time: slot.time } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: slot.at, channelId: 'reminders' },
    });
  }
  return slots.length;
}
