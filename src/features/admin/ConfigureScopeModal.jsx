import React, { useState } from 'react';
import { Modal } from '../../components/ui/dialog';
import { notify, confirmDialog } from '../../components/ui/feedback';
import { adminApi } from '../../lib/api';
import { Search, CheckCircle, UserX } from 'lucide-react';
import {
  saveButtonLabel,
  confirmMoveMessage,
  chooseable,
  departmentMembers,
  whoWouldMove,
  movingNames,
  fullName,
} from './team-words';

// Configure Scope: sets which employees a manager leads.
//
// Changes:
//   - tick many, save once
//   - add a whole department
//   - search
//   - a warning before saving when people move from another manager
//   - only people who can be in a team are listed (active employees)
//
// props:
//   manager      the manager being configured
//   users        every user, each with manager: { id, name } | null
//   departments  [{ id, name }]
//   onClose      close without saving
//   onSaved(result)  called after a successful save
//
// The page mounts this afresh for each manager it is opened for (by `key`), so
// the ticks always start as that manager's current team.
export default function ConfigureScopeModal({ manager, users, departments, onClose, onSaved }) {
  // The ticks start as the manager's current team, read from the user list, so
  // no extra request is needed and the list is never out of step with the page.
  const [ticked, setTicked] = useState(() => (users || []).filter((u) => u.manager?.id === manager?.id).map((u) => u.id));
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  if (!manager) return null;

  const options = chooseable(users, manager.id);
  const q = search.trim().toLowerCase();
  const shown = q
    ? options.filter((u) => fullName(u).toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q))
    : options;

  // Ticked people who are under another manager: saving moves them.
  const wouldMove = whoWouldMove(ticked, options, manager.id);

  const toggle = (id) =>
    setTicked((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const addDepartment = (departmentId) =>
    setTicked((prev) => [...new Set([...prev, ...departmentMembers(options, departmentId).map((u) => u.id)])]);

  const save = async () => {
    const moving = movingNames(wouldMove);
    if (moving.length > 0) {
      const ok = await confirmDialog(confirmMoveMessage(moving).replace(/\n/g, ' '));
      if (!ok) return;
    }
    try {
      setSaving(true);
      const res = await adminApi.setManagerTeam(manager.id, ticked);
      const moved = res.data?.moved?.length || 0;
      if (moved > 0) notify.success(`Team saved. ${moved} ${moved === 1 ? 'person moved' : 'people moved'} from another manager.`);
      else notify.success('Team saved.');
      onSaved(res.data);
      onClose();
    } catch (err) {
      // The server refused the whole list, so nothing was half-changed. The
      // page reloads its list all the same, in case the list is out of date.
      notify.error(err.message);
      onSaved(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => { if (!o) onClose(); }} sheetOnMobile>
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-lg p-6 border border-slate-100 sheet-card">
        <h2 className="text-base font-bold text-slate-900 mb-1">
          Configure Scope: {fullName(manager)}
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Choose who this manager can assign work to. Each person can have only one manager.
        </p>

        {/* Search */}
        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mb-3">
          <Search className="w-4 h-4 text-slate-500 mr-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people..."
            className="w-full text-xs text-slate-800 bg-transparent focus:outline-none"
          />
        </div>

        {/* Departments */}
        <div className="flex flex-wrap gap-2 mb-3">
          {(departments || []).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => addDepartment(d.id)}
              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-brand-light hover:border-brand"
            >
              + {d.name}
            </button>
          ))}
        </div>

        {/* People */}
        <div className="max-h-72 overflow-y-auto border border-slate-100 rounded-xl p-2 bg-slate-50 mb-4 space-y-1">
          {shown.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-6">No employees match.</p>
          )}
          {shown.map((u) => {
            const isTicked = ticked.includes(u.id);
            const other = u.manager && u.manager.id !== manager.id ? u.manager.name : null;
            return (
              <label
                key={u.id}
                className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                  isTicked ? 'bg-brand-light border-brand' : 'bg-white border-slate-200 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isTicked}
                  onChange={() => toggle(u.id)}
                  className="w-4 h-4 accent-brand shrink-0"
                />
                <span className="flex-1 min-w-0">
                  <span className={`block truncate ${isTicked ? 'font-semibold text-brand-dark' : 'text-slate-700'}`}>
                    {fullName(u)}
                  </span>
                  <span className="block text-[10px] text-slate-500 truncate">{u.email}</span>
                  {other && (
                    <span className="block text-[10px] text-amber-700">
                      Currently under {other} — saving moves them here
                    </span>
                  )}
                </span>
                {isTicked && <CheckCircle className="w-4 h-4 text-brand shrink-0" />}
              </label>
            );
          })}
        </div>

        {/* What saving will do */}
        <div className="text-[11px] text-slate-600 mb-4 min-h-[1rem]">
          {ticked.length === 0 ? (
            <span className="flex items-center gap-1.5 text-amber-700">
              <UserX className="w-3.5 h-3.5" />
              Saving with nobody ticked leaves this manager with no team.
            </span>
          ) : (
            <span>
              {ticked.length} {ticked.length === 1 ? 'person' : 'people'} in the team.
              {wouldMove.length > 0 && (
                <strong className="text-amber-700">
                  {' '}
                  {wouldMove.length === 1 ? 'One of them moves' : `${wouldMove.length} of them move`} from another manager.
                </strong>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="px-5 py-2 bg-brand hover:bg-brand-dark text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {saveButtonLabel(wouldMove.length, saving)}
          </button>
        </div>
      </div>
    </Modal>
  );
}
