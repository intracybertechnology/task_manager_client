import React, { useEffect, useState } from 'react';
import { Modal } from './dialog';
import { notify, confirmDialog } from './feedback';
import { taskApi } from '../../lib/api';
import TaskTimeEditor from './task-time-editor';
import { formatMinutes } from '../../lib/utils';
import { MessageSquare, Send, Calendar, Clock, UserPlus } from 'lucide-react';

const STATUS_OPTIONS = ['TODO', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];

const priorityBadge = (p) =>
  p === 'URGENT'
    ? 'bg-red-100 text-red-700 border-red-200'
    : p === 'HIGH'
    ? 'bg-amber-100 text-amber-700 border-amber-200'
    : p === 'LOW'
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : 'bg-brand-light text-brand-dark border-brand-light';

const statusBadge = (s) =>
  s === 'COMPLETED'
    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
    : s === 'IN_PROGRESS'
    ? 'bg-brand-light text-brand-dark border-brand-light'
    : s === 'ON_HOLD'
    ? 'bg-amber-100 text-amber-800 border-amber-200'
    : s === 'MISSED'
    ? 'bg-red-100 text-red-700 border-red-200'
    : 'bg-slate-100 text-slate-800 border-slate-200';

// One task-details popup, shared by My Tasks and Today, so the two can't drift.
// `assignment` is one item from my-tasks / my-today:
//   { assignment_id, assignment_status, task_id, task?, assigned_by? }
// When only task_id is known (from Today), the full task is fetched.
export default function TaskDetailsModal({ assignment, onClose, onChanged }) {
  const [task, setTask] = useState(assignment?.task || null);
  const [status, setStatus] = useState(assignment?.assignment_status || assignment?.status || 'TODO');
  const [loading, setLoading] = useState(!assignment?.task);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [newComment, setNewComment] = useState('');

  const taskId = assignment?.task?.id || assignment?.task_id;

  useEffect(() => {
    if (!assignment) return;
    setStatus(assignment.assignment_status || assignment.status || 'TODO');
    if (assignment.task) {
      setTask(assignment.task);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    taskApi
      .getById(taskId)
      .then((res) => {
        if (alive) setTask(res.data);
      })
      .catch((err) => notify.error(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [assignment, taskId]);

  if (!assignment) return null;

  const changeStatus = async (next) => {
    if (next === status) return;
    const label = (s) => String(s).replace('_', ' ').toLowerCase();
    const confirmed = await confirmDialog(
      `Change "${task?.title || 'this task'}" from ${label(status)} to ${label(next)}?`
    );
    if (!confirmed) return;
    try {
      setUpdatingStatus(true);
      await taskApi.updateStatus(assignment.assignment_id, next, 'Changed from task details');
      setStatus(next);
      if (onChanged) await onChanged();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await taskApi.addComment(taskId, newComment, assignment.assignment_id);
      setNewComment('');
      const res = await taskApi.getById(taskId);
      setTask(res.data);
    } catch (err) {
      notify.error(err.message);
    }
  };

  const assignedByName =
    assignment.assigned_by?.first_name || assignment.task?.creator?.first_name || task?.creator?.first_name;
  const assignedByLast =
    assignment.assigned_by?.last_name || assignment.task?.creator?.last_name || task?.creator?.last_name;

  return (
    <Modal open onOpenChange={(o) => { if (!o) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        <div className="p-6 border-b border-slate-100 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${priorityBadge(task?.priority)}`}>
                {task?.priority || '—'} Priority
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${statusBadge(status)}`}>
                {status.replace('_', ' ')}
              </span>
              {task?.task_date && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-slate-50 text-slate-600 border-slate-200">
                  {task.task_date}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900">{task?.title || 'Loading…'}</h2>
            {assignedByName && (
              <p className="text-xs text-slate-500 mt-1">Assigned by {assignedByName} {assignedByLast}</p>
            )}
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-600 p-1" aria-label="Close">✕</button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {loading && <p className="text-xs text-slate-500">Loading task…</p>}

          {task && (
            <>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Description</h4>
                <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed border border-slate-100">
                  {task.description || 'No description.'}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                {task.due_date && (
                  <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Due {task.due_date}</span>
                )}
                {task.estimated_minutes && (
                  <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Est {formatMinutes(task.estimated_minutes)}</span>
                )}
                {task.project && (
                  <span className="flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" /> {task.project.name}</span>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Update your progress</h4>
                <div className="flex items-center gap-2 flex-wrap">
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st}
                      disabled={updatingStatus}
                      onClick={() => changeStatus(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        status === st ? 'bg-brand text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scheduled time, editable (rules enforced on the server) */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Scheduled time</h4>
                <TaskTimeEditor
                  assignment={{ assignment_id: assignment.assignment_id, assignment_status: status, task }}
                  onSaved={async () => {
                    const res = await taskApi.getById(taskId);
                    setTask(res.data);
                    if (onChanged) await onChanged();
                  }}
                />
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5" /> Comments
                </h4>
                <div className="space-y-3 mb-4 max-h-48 overflow-y-auto pr-1">
                  {(task.comments || []).length > 0 ? (
                    task.comments.map((c) => (
                      <div key={c.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800">{c.author?.first_name} {c.author?.last_name}</span>
                          <span className="text-slate-500 text-[10px]">
                            {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{c.comment}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 italic">No comments yet.</p>
                  )}
                </div>
                <form onSubmit={addComment} className="flex gap-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a progress note…"
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                  <button type="submit" className="px-4 py-2 bg-brand text-white rounded-lg text-xs font-semibold hover:bg-brand-dark flex items-center gap-1.5">
                    <Send className="w-3 h-3" /> Send
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
