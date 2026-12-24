import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../js/localPlan.js';

const NOW = new Date(2026, 11, 22, 10, 0); // 22 Dec 2026, 10:00
const at = (d, h, m = 0) => new Date(2026, 11, 22 + d, h, m).getTime();
const med = (id, name, over = {}) => ({
  id, name, dose: 4, perDay: 1, blisters: 3, perBlister: 10, startQ: 0, times: ['08:00'], fired: {}, log: [], ...over,
});
const keys = (slots) => slots.map((s) => `${s.at.getDate()} ${s.time}`);

test('plans the next days, skipping times that have already passed today', () => {
  const slots = plan([med('a', 'Vitamin D')], NOW);
  assert.deepEqual(keys(slots), ['23 08:00', '24 08:00', '25 08:00', '26 08:00', '27 08:00', '28 08:00']);
  assert.ok(slots.every((s) => s.items.length === 1 && s.items[0].name === 'Vitamin D'));
});

test('medicines at the same time share one slot', () => {
  const slots = plan([med('a', 'Vitamin D'), med('b', 'Magnezyum', { times: ['08:00', '21:00'] })], NOW);
  const first = slots.find((s) => s.at.getDate() === 22);
  assert.equal(first.time, '21:00'); // today only the evening time is still to come
  const next = slots.find((s) => s.at.getDate() === 23 && s.time === '08:00');
  assert.equal(next.items.length, 2);
});

test('shelved, used-up and time-less medicines are not planned', () => {
  assert.deepEqual(plan([med('a', 'x', { shelved: true }), med('b', 'y', { startQ: 120 }), med('c', 'z', { times: [] })], NOW), []);
});

test('a dose taken early today covers the reminder that has not come yet', () => {
  const m = med('a', 'Vitamin D', { times: ['08:00', '21:00'], perDay: 2, log: [{ t: at(0, 7), q: 4 }, { t: at(0, 9, 30), q: 4 }] });
  const slots = plan([m], NOW);
  assert.ok(!slots.some((s) => s.at.getDate() === 22 && s.time === '21:00'), 'the evening dose was taken in advance');
  const m2 = med('a', 'Vitamin D', { times: ['08:00', '21:00'], perDay: 2, log: [{ t: at(0, 8, 5), q: 4 }] });
  assert.ok(plan([m2], NOW).some((s) => s.at.getDate() === 22 && s.time === '21:00'), 'only the morning one was taken');
});

test('at most 60 notifications are planned, soonest first', () => {
  const times = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
  const slots = plan([med('a', 'x', { times }), med('b', 'y', { times: ['07:00', '09:00', '11:00'] })], NOW);
  assert.equal(slots.length, 60);
  for (let i = 1; i < slots.length; i++) assert.ok(slots[i - 1].at <= slots[i].at);
});

const keysR = (slots) => slots.map((s) => `${s.at.getDate()} ${String(s.at.getHours()).padStart(2, '0')}:${String(s.at.getMinutes()).padStart(2, '0')} r${s.repeat}`);

test('nag: a reminder that has passed untaken repeats every hour until 22:00 (today and tomorrow only)', () => {
  const slots = plan([med('a', 'Vitamin D')], NOW, { nag: true }); // 08:00 reminder, now 10:00, nothing taken
  const today = keysR(slots).filter((k) => k.startsWith('22 '));
  assert.deepEqual(today, ['22 11:00 r3', '22 12:00 r4', '22 13:00 r5', '22 14:00 r6', '22 15:00 r7', '22 16:00 r8', '22 17:00 r9', '22 18:00 r10', '22 19:00 r11', '22 20:00 r12', '22 21:00 r13', '22 22:00 r14']);
  const tomorrow = keysR(slots).filter((k) => k.startsWith('23 '));
  assert.equal(tomorrow[0], '23 08:00 r0');
  assert.equal(tomorrow[1], '23 09:00 r1');
  assert.equal(tomorrow.length, 15, 'the reminder and 14 repeats, up to 22:00');
  assert.ok(!keysR(slots).some((k) => k.startsWith('24 ') && /r[1-9]/.test(k)), 'no repeats after tomorrow');
});

test('nag off: no repeats at all', () => {
  assert.ok(plan([med('a', 'Vitamin D')], NOW, { nag: false }).every((s) => s.repeat === 0));
});

test('nag: repeats stop at the next reminder time of the same medicine', () => {
  const slots = plan([med('a', 'x', { times: ['08:00', '12:00'] })], new Date(2026, 11, 22, 7, 0), { nag: true });
  const today = keysR(slots).filter((k) => k.startsWith('22 '));
  assert.deepEqual(today.slice(0, 5), ['22 08:00 r0', '22 09:00 r1', '22 10:00 r2', '22 11:00 r3', '22 12:00 r0']);
});

test('nag: a dose taken today removes the repeats of the reminder it covers', () => {
  const taken = med('a', 'Vitamin D', { log: [{ t: at(0, 9), q: 4 }] });
  const slots = plan([taken], NOW, { nag: true });
  assert.ok(!keysR(slots).some((k) => k.startsWith('22 ')), 'today is done: neither the reminder nor repeats');
  assert.ok(keysR(slots).some((k) => k === '23 08:00 r0'));
});

test('repeats never push the reminders out of the limit', () => {
  const times = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
  const slots = plan([med('a', 'x', { times }), med('b', 'y', { times })], NOW, { nag: true });
  assert.ok(slots.length <= 60);
  const mainsKept = slots.filter((s) => s.repeat === 0).length;
  assert.equal(mainsKept, plan([med('a', 'x', { times }), med('b', 'y', { times })], NOW, { nag: false }).length, 'every reminder is still there');
});

test('the "taken two days in a row" question is planned for today and tomorrow, for medicines without reminder times', () => {
  const m = med('a', 'Vitamin D', { times: [], log: [{ t: at(-2, 14), q: 4 }, { t: at(-1, 14, 30), q: 4 }] });
  const slots = plan([m], NOW);
  const asks = slots.filter((s) => s.kind === 'ask');
  assert.equal(asks.length, 1, 'today: 14:00 is still to come; tomorrow needs today\'s dose');
  assert.equal(asks[0].time, '14:00');
  assert.equal(asks[0].items[0].kind, 'ask');
  // taking today's dose cancels today's question and plans tomorrow's
  const taken = med('a', 'Vitamin D', { times: [], log: [...m.log, { t: at(0, 9, 45), q: 4 }] });
  const next = plan([taken], NOW).filter((s) => s.kind === 'ask');
  assert.deepEqual(next.map((s) => `${s.at.getDate()} ${s.time}`), ['23 09:45']);
});

test('no question for a medicine that already has reminder times', () => {
  const m = med('a', 'x', { times: ['08:00'], log: [{ t: at(-2, 14), q: 4 }, { t: at(-1, 14), q: 4 }] });
  assert.ok(!plan([m], NOW).some((s) => s.kind === 'ask'));
});
