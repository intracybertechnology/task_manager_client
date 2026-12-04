import React, { useState } from 'react';
import { notify, confirmDialog } from '../../components/ui/feedback';
import { taskApi } from '../../lib/api';
import { BellRing, Check, Pencil, X } from 'lucide-react';

// The "Follow up" row in a manager's task popup.
//
//   no follow-up yet   a date, an optional note, and a Set follow-up button
//   follow-up set      the date and note, with Done and Change date
//   after it fired     the same, with a "Notified" mark
//
// Only a manager or an admin is shown this. The follow-up is their reminder.
//
// props:
//   taskId
//   followup   { id, due_date, note, status, notified_at } | null
//   onChanged(followup)   called with the new follow-up after any change
export default function FollowupRow({ taskId, followup, onChanged }) {
  const [editing, setEditing] = useState(!followup);
  const [dueDate, setDueDate] = useState(followup?.due_date || '');
  const [note, setNote] = useState(followup?.note || '');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!dueDate) {
      notify.error('Choose a date for the follow-up.');
      return;
    }
    try {
      setBusy(true);
      const res = await taskApi.setFollowup(taskId, dueDate, note || null);
      const f = res.data;
      onChanged(f);
      setEditing(false);
      notify.success(`Follow-up set for ${f.due_date}.`);
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const markDone = async () => {
    const ok = await confirmDialog('Mark this follow-up as done? You will not be reminded about it again.');
    if (!ok) return;
    try {
      setBusy(true);
      const res = await taskApi.markFollowupDone(followup.id);
      onChanged(res.data);
    } catch (err) {
      notify.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEditing = () => {
    setDueDate(followup?.due_date || '');
    setNote(followup?.note || '');
    setEditing(true);
  };

  const done = followup?.status === 'DONE';
  const notified = followup?.status === 'NOTIFIED';

  return (
    <div>
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-2">
        <BellRing className="w-3.5 h-3.5" /> Follow up
      </h4>

      {editing ? (
        <form onSubmit={save} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Follow-up date"
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
            />
            <button
              type="submit"
              disabled={busy || !dueDate}
              className="px-4 py-2 bg-brand text-white rounded-lg text-xs font-semibold hover:bg-brand-dark disabled:opacity-50"
            >
              {followup ? 'Save follow-up' : 'Set follow-up'}
            </button>
            {followup && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Cancel
              </button>
            )}
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            placeholder="Optional note: what to follow up about"
            aria-label="Follow-up note"
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
          />
          <p className="text-[10px] text-slate-500">
            You will be reminded on the date. It is not shown to the people assigned.
          </p>
        </form>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              Follow up on {followup.due_date}
              {notified && (
                <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-light text-brand-dark">
                  Notified
                </span>
              )}
              {done && (
                <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                  Done
                </span>
              )}
            </p>
            {followup.note && <p className="text-xs text-slate-600 mt-0.5 break-words">{followup.note}</p>}
          </div>
          {!done && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={markDone}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50 flex items-center gap-1"
              >
                <Check className="w-3 h-3" /> Done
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
      )}
    </div>
  );
}
