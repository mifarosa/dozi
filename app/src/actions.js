// What the buttons do. The same rules as js/actions.js of the web app, written for the phone's screens.
import { Alert } from 'react-native';
import { state, commit, findMed } from '../../js/state.js';
import { remainingQ } from '../../js/store.js';
import { dayComplete, parseTimes } from '../../js/reminders.js';
import { learnedAsk } from '../../js/learned.js';
import { dayKey } from '../../js/dates.js';
import { t } from '../../js/i18n.js';

// Resolves true when the person confirms. (Alert callbacks do not return, so it is wrapped in a promise.)
export const confirmAction = (message) => new Promise((resolve) => {
  Alert.alert('', message, [
    { text: t('cancel'), style: 'cancel', onPress: () => resolve(false) },
    { text: 'OK', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) });
});

// at: a timestamp for the dose (default now).
export async function take(m, q, at = Date.now()) {
  const amount = Math.min(q, remainingQ(m));
  if (amount <= 0) return;
  // Today's dose is already complete: ask before logging an extra one.
  if (dayComplete(m) && !(await confirmAction(t('confirm.extraDose')))) return;
  m.shelved = false; // taking it means it is in use again
  m.log.push({ t: Math.min(at, Date.now()), q: amount });
  commit();
}

export function undo(m) {
  m.log.pop();
  commit();
}

export async function removeIntake(medId, at) {
  const med = findMed(medId);
  const i = med ? med.log.findIndex((e) => e.t === at) : -1;
  if (i >= 0 && (await confirmAction(t('confirm.removeIntake')))) {
    med.log.splice(i, 1);
    commit();
  }
}

export async function removeExtra(id) {
  if (!(await confirmAction(t('confirm.removeExtra')))) return;
  state.extras = state.extras.filter((x) => x.id !== id);
  commit();
}

export async function deleteMed(m) {
  if (!(await confirmAction(t('confirm.deleteMed', { name: m.name })))) return false;
  state.meds = state.meds.filter((x) => x.id !== m.id);
  commit();
  return true;
}

// Put a medicine on the shelf (not in use: no reminders, no new-box question) or take it down.
export function setShelved(id, shelved) {
  const m = findMed(id);
  if (!m) return;
  m.shelved = shelved;
  commit();
}

// "Later": do not ask about this medicine's new box again today.
export function askLater(id) {
  const m = findMed(id);
  if (!m) return;
  m.askedBox = dayKey(new Date());
  commit();
}

// The "taken two days in a row" question (js/learned.js): took it / not today / remind me every day.
export function answerAsk(kind, id) {
  const m = findMed(id);
  if (!m) return;
  const now = new Date();
  if (kind === 'take') {
    m.log.push({ t: now.getTime(), q: Math.min(m.dose, remainingQ(m)) });
  } else if (kind === 'no') {
    m.learnNo = dayKey(now);
  } else {
    const ask = learnedAsk(m, now);
    if (ask) m.times = parseTimes([...(m.times || []), ask.time]);
  }
  commit();
}
