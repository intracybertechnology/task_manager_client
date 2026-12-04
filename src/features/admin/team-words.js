// The words the admin sees about a team change. Pure functions: given the
// server's answer, return the sentence. No React here, so they are tested
// without rendering anything (tests/team-words.test.mjs).

// Joins names the way a person would read them: "A", "A and B", "A, B and C".
export const joinNames = (names) => {
  const list = (names || []).filter(Boolean);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
};

// The confirmation after an account change. Returns '' when nothing happened
// to anyone's team, so the caller shows no extra message.
//   result.team comes from the server:
//     null                                   nothing changed for the team
//     { action: 'detach', detached: [...] }  these people lost their manager
//     { action: 'unlink', unlinked: true }   this person left a manager's team
export const teamChangeMessage = (user, result) => {
  const change = result?.team;
  if (!change) return '';
  const who = user ? `${user.first_name} ${user.last_name}`.trim() : 'This person';

  if (change.action === 'detach') {
    const names = (change.detached || []).map((d) => d.name);
    if (names.length === 0) return '';
    return `${joinNames(names)} now ${names.length === 1 ? 'has' : 'have'} no manager, because ${who} ${result.is_active === false ? 'was deactivated' : 'is no longer a manager'}.`;
  }
  if (change.action === 'unlink') {
    return `${who} was removed from their manager's team, because they are no longer an employee.`;
  }
  return '';
};

// What the Save button says before saving, when ticking people who already
// belong to another manager. Returns '' when nobody would move.
export const saveButtonLabel = (movingCount, saving) => {
  if (saving) return 'Saving...';
  if (!movingCount) return 'Save team';
  return `Save team (${movingCount} ${movingCount === 1 ? 'person moves' : 'people move'} from another manager)`;
};

// The question asked before moving people between managers.
export const confirmMoveMessage = (moving) => {
  const list = moving || [];
  if (list.length === 0) return '';
  const lines = list.map((m) => `${m.name} — currently under ${m.from_manager_name || 'another manager'}`);
  return [
    `${list.length === 1 ? 'This person is' : 'These people are'} already under another manager.`,
    'Each person can have only one manager, so saving moves them:',
    ...lines,
  ].join('\n');
};

// The label in the Manager column.
export const managerLabel = (manager) => (manager && manager.name ? manager.name : 'No manager');

// Who is listed to choose from in Configure Scope: only people who can be in a
// team, which is active employees who are not the manager themselves.
export const chooseable = (users, managerId) =>
  (users || []).filter((u) => u.role === 'EMPLOYEE' && u.is_active !== false && u.id !== managerId);

// A department's members, out of the list that can be chosen.
export const departmentMembers = (chooseableUsers, departmentId) =>
  chooseableUsers.filter((u) => u.department?.id === departmentId);

// Out of the ticked people, those who would be taken from another manager.
// managerOf: { employeeId: managerName } for everyone in the list.
export const whoWouldMove = (tickedIds, chooseableUsers, managerId) =>
  chooseableUsers.filter((u) => tickedIds.includes(u.id) && u.manager && u.manager.id !== managerId);

// The names of the people a tick would move, for the confirm box.
export const movingNames = (wouldMove) => wouldMove.map((m) => ({ name: `${m.first_name} ${m.last_name}`, from_manager_name: m.manager?.name }));

export const fullName = (u) => (u ? `${u.first_name || ''} ${u.last_name || ''}`.trim() : '');

// The question asked before an admin changes someone's role. It says what the
// change does to a team, when it affects one. labels: { ADMIN: 'Admin', ... }.
//   user.managedEmployees      the people this manager leads
//   user.reportingManagers     the manager(s) this person is under
export const roleChangeQuestion = (user, nextRole, labels = { ADMIN: 'Admin', MANAGER: 'Manager', EMPLOYEE: 'Employee' }) => {
  if (!user) return '';
  const name = fullName(user);
  const question = `Change ${name}'s role from ${labels[user.role] || user.role} to ${labels[nextRole] || nextRole}?`;

  // A manager who stops leading: their people are left with no manager.
  if (user.role === 'MANAGER' && nextRole !== 'MANAGER') {
    const team = user.managedEmployees || [];
    if (team.length > 0) {
      const names = joinNames(team.map(fullName));
      const who = team.length === 1 ? `${names} has` : `${names} have`;
      return `${question} ${who} ${name} as a manager. After this change ${team.length === 1 ? 'this person has' : 'they have'} no manager.`;
    }
  }
  // An employee who stops being one: they leave their manager's team.
  if (user.role === 'EMPLOYEE' && nextRole !== 'EMPLOYEE') {
    const managers = user.reportingManagers || [];
    if (managers.length > 0) {
      const names = joinNames(managers.map(fullName));
      return `${question} ${name} is in ${names}'s team. After this change they are removed from it.`;
    }
  }
  return question;
};
