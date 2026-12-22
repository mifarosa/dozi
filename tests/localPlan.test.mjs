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
