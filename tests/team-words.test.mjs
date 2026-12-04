// Tests for the words and lists around a team change. No React, no network.
// Run from the client folder:  node tests/team-words.test.mjs
import assert from 'node:assert/strict';
import {
  joinNames,
  teamChangeMessage,
  saveButtonLabel,
  confirmMoveMessage,
  managerLabel,
  chooseable,
  departmentMembers,
  whoWouldMove,
  movingNames,
  fullName,
  roleChangeQuestion,
} from '../src/features/admin/team-words.js';

let passed = 0;
let failed = 0;
const test = (label, fn) => {
  try {
    fn();
    passed++;
    console.log(`  ok  ${label}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL ${label}\n       ${err.message}`);
  }
};

const E = (id, over = {}) => ({ id, first_name: id, last_name: 'Last', role: 'EMPLOYEE', is_active: true, ...over });

// ── joining names ────────────────────────────────────────────────────────────
test('names are joined the way a person reads them', () => {
  assert.equal(joinNames([]), '');
  assert.equal(joinNames(undefined), '');
  assert.equal(joinNames(['Asha']), 'Asha');
  assert.equal(joinNames(['Asha', 'Vijay']), 'Asha and Vijay');
  assert.equal(joinNames(['Asha', 'Vijay', 'Priya']), 'Asha, Vijay and Priya');
});

test('blank names are dropped, not shown as empty words', () => {
  assert.equal(joinNames(['Asha', '', null, 'Vijay']), 'Asha and Vijay');
});

// ── the message after deactivating or changing a role ────────────────────────
const meera = { first_name: 'Meera', last_name: 'Menon' };

test('deactivating a manager with a team names the people who lost them', () => {
  const msg = teamChangeMessage(meera, { is_active: false, team: { action: 'detach', detached: [{ id: '1', name: 'Vijay Kumar' }, { id: '2', name: 'Priya Nair' }] } });
  assert.equal(msg, 'Vijay Kumar and Priya Nair now have no manager, because Meera Menon was deactivated.');
});

test('one person "has" no manager; several "have"', () => {
  const one = teamChangeMessage(meera, { is_active: false, team: { action: 'detach', detached: [{ name: 'Vijay Kumar' }] } });
  assert.match(one, /Vijay Kumar now has no manager/);
});

test('a role change says "no longer a manager", not "deactivated"', () => {
  const msg = teamChangeMessage(meera, { is_active: true, team: { action: 'detach', detached: [{ name: 'Vijay Kumar' }] } });
  assert.match(msg, /is no longer a manager/);
  assert.doesNotMatch(msg, /deactivated/);
});

test('a manager with no team gives no message: nobody was affected', () => {
  assert.equal(teamChangeMessage(meera, { is_active: false, team: { action: 'detach', detached: [] } }), '');
});

test('an employee who becomes a manager is said to have left their team', () => {
  const msg = teamChangeMessage(E('Vijay'), { is_active: true, team: { action: 'unlink', unlinked: true } });
  assert.equal(msg, 'Vijay Last was removed from their manager\'s team, because they are no longer an employee.');
});

test('nothing changed: no message, in every shape the server may send', () => {
  assert.equal(teamChangeMessage(meera, {}), '');
  assert.equal(teamChangeMessage(meera, { team: null }), '');
  assert.equal(teamChangeMessage(meera, { team: undefined }), '');
  assert.equal(teamChangeMessage(meera, { team: { action: 'keep' } }), '');
  assert.equal(teamChangeMessage(meera, { team: { action: 'detach' } }), '');
  assert.equal(teamChangeMessage(meera, { team: { action: 'whatever' } }), '');
});

test('deactivating an ordinary employee gives no message: their link is kept', () => {
  assert.equal(teamChangeMessage(E('Vijay'), { is_active: false, team: null }), '');
});

// ── the Save button and the confirm box ──────────────────────────────────────
test('the Save button counts the people who move', () => {
  assert.equal(saveButtonLabel(0, false), 'Save team');
  assert.equal(saveButtonLabel(1, false), 'Save team (1 person moves from another manager)');
  assert.equal(saveButtonLabel(3, false), 'Save team (3 people move from another manager)');
  assert.equal(saveButtonLabel(3, true), 'Saving...');
});

test('the confirm box names each person and where they come from', () => {
  const msg = confirmMoveMessage([{ name: 'Vijay Kumar', from_manager_name: 'Rahul Rao' }]);
  assert.match(msg, /This person is already under another manager/);
  assert.match(msg, /Vijay Kumar — currently under Rahul Rao/);
  const many = confirmMoveMessage([{ name: 'A', from_manager_name: 'X' }, { name: 'B', from_manager_name: 'Y' }]);
  assert.match(many, /These people are already under another manager/);
  assert.match(many, /A — currently under X/);
  assert.match(many, /B — currently under Y/);
});

test('nobody moving means no confirm box', () => {
  assert.equal(confirmMoveMessage([]), '');
  assert.equal(confirmMoveMessage(undefined), '');
});

test('a manager with no name is still described, not left blank', () => {
  assert.match(confirmMoveMessage([{ name: 'A' }]), /currently under another manager/);
});

// ── the Manager column ───────────────────────────────────────────────────────
test('the Manager column shows the name, or says there is none', () => {
  assert.equal(managerLabel({ id: '1', name: 'Meera Menon' }), 'Meera Menon');
  assert.equal(managerLabel(null), 'No manager');
  assert.equal(managerLabel(undefined), 'No manager');
  assert.equal(managerLabel({ id: '1' }), 'No manager');
});

// ── who can be chosen for a team ─────────────────────────────────────────────
const users = [
  E('vijay', { department: { id: 'eng', name: 'Engineering' } }),
  E('priya', { department: { id: 'eng', name: 'Engineering' } }),
  E('kiran', { is_active: false }),
  E('meera', { role: 'MANAGER' }),
  E('admin', { role: 'ADMIN' }),
];

test('only active employees are listed, and never the manager themselves', () => {
  assert.deepEqual(chooseable(users, 'someone-else').map((u) => u.id), ['vijay', 'priya']);
  assert.deepEqual(chooseable(users, 'vijay').map((u) => u.id), ['priya']);
});

test('is_active missing counts as active: an older server sends no flag', () => {
  assert.equal(chooseable([E('x', { is_active: undefined })], 'm').length, 1);
});

test('a department adds only its own people, out of those who can be chosen', () => {
  assert.deepEqual(departmentMembers(chooseable(users, 'm'), 'eng').map((u) => u.id), ['vijay', 'priya']);
  assert.deepEqual(departmentMembers(chooseable(users, 'm'), 'design'), []);
});

test('who would move: ticked people who are under a different manager', () => {
  const withManagers = [
    { ...users[0], manager: { id: 'rahul', name: 'Rahul Rao' } },
    { ...users[1], manager: { id: 'meera', name: 'Meera Menon' } },
  ];
  // Saving Meera's team: Vijay moves from Rahul, Priya is already hers.
  assert.deepEqual(whoWouldMove(['vijay', 'priya'], withManagers, 'meera').map((u) => u.id), ['vijay']);
  assert.deepEqual(whoWouldMove(['priya'], withManagers, 'meera'), []);
});

test('someone with no manager does not "move"', () => {
  assert.deepEqual(whoWouldMove(['vijay'], [users[0]], 'meera'), []);
});

test('moving names carry the other manager', () => {
  const moved = whoWouldMove(['vijay'], [{ ...users[0], manager: { id: 'rahul', name: 'Rahul Rao' } }], 'meera');
  assert.deepEqual(movingNames(moved), [{ name: 'vijay Last', from_manager_name: 'Rahul Rao' }]);
});

test('full name copes with a missing part', () => {
  assert.equal(fullName({ first_name: 'Asha', last_name: 'Admin' }), 'Asha Admin');
  assert.equal(fullName({ first_name: 'Asha' }), 'Asha');
  assert.equal(fullName(null), '');
});

// ── the question before a role change ────────────────────────────────────────
const manager = {
  first_name: 'Meera',
  last_name: 'Menon',
  role: 'MANAGER',
  managedEmployees: [{ first_name: 'Vijay', last_name: 'Kumar' }, { first_name: 'Priya', last_name: 'Nair' }],
};
const employee = {
  first_name: 'Arjun',
  last_name: 'Das',
  role: 'EMPLOYEE',
  reportingManagers: [{ first_name: 'Meera', last_name: 'Menon' }],
};

test('a role change always names the person, the old role and the new one', () => {
  const q = roleChangeQuestion(manager, 'ADMIN');
  assert.match(q, /Change Meera Menon's role from Manager to Admin\?/);
});

test('demoting a manager with a team warns that the team loses its manager, with "have"', () => {
  const q = roleChangeQuestion(manager, 'EMPLOYEE');
  assert.ok(q.includes('Vijay Kumar and Priya Nair have Meera Menon as a manager. After this change they have no manager.'), q);
});

test('demoting a manager with ONE team member reads "has"', () => {
  const one = { ...manager, managedEmployees: [manager.managedEmployees[0]] };
  const q = roleChangeQuestion(one, 'EMPLOYEE');
  assert.ok(q.includes('Vijay Kumar has Meera Menon as a manager. After this change this person has no manager.'), q);
});

test('demoting a manager with no team asks the plain question', () => {
  const q = roleChangeQuestion({ ...manager, managedEmployees: [] }, 'EMPLOYEE');
  assert.equal(q, "Change Meera Menon's role from Manager to Employee?");
});

test('promoting an employee who is in a team warns they leave it', () => {
  const q = roleChangeQuestion(employee, 'MANAGER');
  assert.match(q, /Arjun Das is in Meera Menon's team\. After this change they are removed from it\./);
});

test('promoting an employee with no manager asks the plain question', () => {
  const q = roleChangeQuestion({ ...employee, reportingManagers: [] }, 'MANAGER');
  assert.equal(q, "Change Arjun Das's role from Employee to Manager?");
});

test('a missing team list does not crash the question', () => {
  assert.equal(roleChangeQuestion({ first_name: 'X', role: 'MANAGER' }, 'EMPLOYEE'), "Change X's role from Manager to Employee?");
  assert.equal(roleChangeQuestion({ first_name: 'X', role: 'EMPLOYEE' }, 'MANAGER'), "Change X's role from Employee to Manager?");
});

test('a role the labels do not know is shown as it is', () => {
  assert.match(roleChangeQuestion(employee, 'AUDITOR'), /to AUDITOR\?/);
});

test('no user, no question', () => {
  assert.equal(roleChangeQuestion(null, 'ADMIN'), '');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
