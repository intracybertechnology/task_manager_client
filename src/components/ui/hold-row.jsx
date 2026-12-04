import React, { useState } from 'react';
import { notify, confirmDialog } from '../../components/ui/feedback';
import { taskApi } from '../../lib/api';
import { PauseCircle, Play, Pencil, X } from 'lucide-react';

// The "Hold" row in a manager's task popup.
//
//   not held      a "Hold" button. It opens a date, an optional reason, and
//                 Hold task. The task leaves the assignees' lists until that day.
//   held          "Held until <date>" and the reason, with Release now and
//                 Change date.
//
// It is called "Held", never "On hold". "On hold" is a status an employee sets
// on their own task, which changes nothing else. Two things with one name and
// one colour, doing different things, only confuse.
//
// Unlike the follow-up, this is about the people assigned: they are told when
// a task is held and when it is released, and the task is not marked missed
// while it is held.
//
// props:
//   taskId
//   task        the task as the server sent it: hold_until, hold_reason
//   canHold     whether this person may hold it (admin, or the task's creator)
//   onChanged(hold)   called with { hold_until, hold_reason } after any change
export default function HoldRow({ taskId, task, canHold, onChanged }) {
  const hold = {
    hold_until: task?.hold_until || null,
    hold_reason: task?.hold_reason || null,
  };
  const isHeld = Boolean(hold.hold_until);

  const [editing, setEditing] = useState(false);
  const [until, setUntil] = useState(hold.hold_until || '');
  const [reason, setReason] = useState(hold.hold_reason || '');
  const [busy, setBusy] = useState(false);

  // Today in the browser, so the date picker cannot offer a past day. The
  // server checks the real date again: this is only for convenience.
  const [minDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });

  const save = async (e) => {
    e.preventDefault();
    if (!until) {
      notify.error('Choose the day this task comes back.');
      return;
    }
    try {
      setBusy(true);
      const res = await taskApi.hold(taskId, until, reason || null);
      onChanged(res.data);
      setEditing(false);
      notify.success(`Held until ${res.data.hold_until}.`);
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const release = async () => {
    const ok = await confirmDialog(
      `Release the hold on "${task?.title || 'this task'}"? It goes back on the assignees' lists now.`
    );
    if (!ok) return;
    try {
      setBusy(true);
      const res = await taskApi.release(taskId);
      onChanged(res.data);
      notify.success('Hold released. The task is back on their lists.');
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEditing = () => {
    setUntil(hold.hold_until || '');
    setReason(hold.hold_reason || '');
    setEditing(true);
  };

  return (
    <div>
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-2">
        <PauseCircle className="w-3.5 h-3.5" /> Hold
      </h4>

      {editing ? (
        <form onSubmit={save} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="date"
              value={until}
              min={minDate}
              onChange={(e) => setUntil(e.target.value)}
              aria-label="Day the task comes back"
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
            />
            <button
              type="submit"
              disabled={busy || !until}
              className="px-4 py-2 bg-brand text-white rounded-lg text-xs font-semibold hover:bg-brand-dark disabled:opacity-50"
            >
              {isHeld ? 'Save hold' : 'Hold task'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
          </div>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Optional reason, shown to the people assigned: e.g. waiting for the client's files"
            aria-label="Reason for the hold"
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
          />
          <p className="text-[10px] text-slate-500">
            It leaves their lists until that day and is not marked missed. On that day it is back by itself.
          </p>
        </form>
      ) : isHeld ? (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-900">Held until {hold.hold_until}</p>
            {hold.hold_reason && <p className="text-xs text-amber-800 mt-0.5 break-words">{hold.hold_reason}</p>}
          </div>
          {canHold && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={release}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50 flex items-center gap-1"
              >
                <Play className="w-3 h-3" /> Release now
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={startEditing}
                className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" /> Change date
              </button>
            </div>
          )}
        </div>
      ) : canHold ? (
        <button
          type="button"
          onClick={startEditing}
          className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 flex items-center gap-1"
        >
          <PauseCircle className="w-3 h-3" /> Hold
        </button>
      ) : null}
    </div>
  );
}
