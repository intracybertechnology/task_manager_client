import { notify, confirmDialog, LoadingSkeleton } from '../../components/ui/feedback';
import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { taskApi } from '../../lib/api';
import TaskDetailsModal from '../../components/ui/task-details-modal';
import { formatMinutes, localDateStr, taskSource } from '../../lib/utils';
import {
  CheckCircle2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowUpDown,
  Repeat,
  UserPlus,
  Undo2,
  PauseCircle,
} from 'lucide-react';

const STATUS_OPTIONS = ['TODO', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
const STATUS_FILTERS = ['ALL', 'TODO', 'IN_PROGRESS', 'ON_HOLD'];

const statusChip = (s) =>
  s === 'COMPLETED'
    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
    : s === 'IN_PROGRESS'
    ? 'bg-brand-light text-brand-dark border-brand-light'
    : s === 'ON_HOLD'
    ? 'bg-amber-100 text-amber-800 border-amber-200'
    : s === 'MISSED'
    ? 'bg-red-100 text-red-700 border-red-200'
    : 'bg-slate-100 text-slate-700 border-slate-200';

const priorityDot = (p) =>
  p === 'URGENT' ? 'bg-red-500' : p === 'HIGH' ? 'bg-amber-500' : p === 'MEDIUM' ? 'bg-brand' : 'bg-slate-300';

// My Tasks is the full record: a paginated table of everything assigned to me.
// Today stays the day view. Rows open the same details popup as Today.
export default function MyTasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [todayProgress, setTodayProgress] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [scope, setScope] = useState('open'); // open | closed | all
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState('due');
  const [dir, setDir] = useState('asc');
  const [page, setPage] = useState(1);
  const limit = 20;

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const [res, today] = await Promise.all([
        taskApi.myTasks({
          page,
          limit,
          scope,
          sort,
          dir,
          ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
        }),
        taskApi.myToday(),
      ]);
      setRows(res.data.items || []);
      setMeta({ page: res.data.page, total: res.data.total, total_pages: res.data.total_pages });
      setTodayProgress(today.data?.progress || null);
    } catch (err) {
      notify.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, scope, sort, dir, statusFilter, search]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // A notification can arrive as ?open=<task_id>: open that task's details.
  useEffect(() => {
    const openId = searchParams.get('open');
    if (!openId) return;
    setSelectedTask({ task_id: openId, assignment_id: null });
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const changeStatus = async (item, next) => {
    if (next === item.assignment_status) return;
    const label = (s) => String(s).replace('_', ' ').toLowerCase();
    const confirmed = await confirmDialog(
      `Change "${item.task.title}" from ${label(item.assignment_status)} to ${label(next)}?`
    );
    if (!confirmed) return;
    try {
      setUpdatingStatus(true);
      await taskApi.updateStatus(item.assignment_id, next, 'Changed from My Tasks');
      await fetchTasks();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const toggleSort = (field) => {
    if (sort === field) setDir(dir === 'asc' ? 'desc' : 'asc');
    else {
      setSort(field);
      setDir('asc');
    }
    setPage(1);
  };

  const SortHeader = ({ field, children, className = '' }) => (
    <th className={`py-3 px-3 font-bold text-slate-500 uppercase tracking-wider ${className}`}>
      <button onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 hover:text-slate-800">
        {children}
        <ArrowUpDown className={`w-3 h-3 ${sort === field ? 'text-brand' : 'text-slate-300'}`} />
      </button>
    </th>
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Assigned Tasks</h1>
          <p className="text-sm text-slate-500 mt-1">
            Everything assigned to you. <span className="font-semibold text-slate-700">{meta.total}</span> in this view.
          </p>
        </div>
      </div>

      {todayProgress && todayProgress.total > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-800">Today's progress</span>
            <span className="text-slate-500">
              <span className="font-bold text-slate-900">{todayProgress.done}</span> of {todayProgress.total} done
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                todayProgress.done === todayProgress.total ? 'bg-emerald-500' : 'bg-brand'
              }`}
              style={{ width: `${Math.round((todayProgress.done / todayProgress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Filters: scope, status, search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs font-semibold">
          {[
            { id: 'open', label: 'Open' },
            { id: 'closed', label: 'Completed' },
            { id: 'all', label: 'All' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setScope(s.id);
                setStatusFilter('ALL');
                setPage(1);
              }}
              className={`px-3 py-1.5 ${scope === s.id ? 'bg-brand text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {scope === 'open' && (
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand"
            aria-label="Filter by status"
          >
            <option value="ALL">Any status</option>
            {STATUS_FILTERS.filter((s) => s !== 'ALL').map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput);
            setPage(1);
          }}
          className="flex items-center gap-1.5 flex-1 min-w-[180px]"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, description or project"
              className="w-full pl-8 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <button type="submit" className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold">
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchInput('');
                setPage(1);
              }}
              className="px-2 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Table (md and up). Cards remain the only view on phones. */}
      {loading ? (
        <LoadingSkeleton />
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">Nothing here in this view.</p>
          <p className="text-xs text-slate-500 mt-1">
            {scope === 'open' ? 'No open tasks match. Try Completed or All.' : 'Try a different filter or search.'}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <SortHeader field="title">Task</SortHeader>
                    <SortHeader field="source">Source</SortHeader>
                    <SortHeader field="assigned_by">Assigned by</SortHeader>
                    <SortHeader field="due">Due</SortHeader>
                    <SortHeader field="status">Status</SortHeader>
                    <th className="py-3 px-3 font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((item) => {
                    const task = item.task || {};
                    const source = taskSource(task, task.template?.frequency);
                    const overdue =
                      item.assignment_status !== 'COMPLETED' && task.due_date && task.due_date < localDateStr();
                    return (
                      <tr key={item.assignment_id} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 max-w-[22rem]">
                          <div className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${priorityDot(task.priority)}`} title={`${task.priority} priority`} />
                            <div className="min-w-0">
                              <p className={`font-semibold truncate ${item.assignment_status === 'COMPLETED' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                {task.title}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">{task.project?.name || task.description}</p>
                              {/* Parked by a manager until a later day. It leaves this list until then. */}
                              {task.hold_until && (
                                <p className="text-[10px] font-bold text-amber-800 inline-flex items-center gap-1">
                                  <PauseCircle className="w-3 h-3" /> On hold until {task.hold_until}
                                  {task.hold_reason ? ` · ${task.hold_reason}` : ''}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            source.key === 'recurring'
                              ? 'bg-violet-50 text-violet-700 border-violet-200'
                              : source.key === 'reassigned'
                              ? 'bg-orange-50 text-orange-700 border-orange-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}>
                            {source.key === 'recurring' ? <Repeat className="w-2.5 h-2.5" /> : source.key === 'reassigned' ? <Undo2 className="w-2.5 h-2.5" /> : <UserPlus className="w-2.5 h-2.5" />}
                            {source.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {source.key === 'recurring' ? '—' : (item.assigned_by?.first_name || task.creator?.first_name || '—')}
                        </td>
                        <td className={`py-2.5 px-3 ${overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                          {task.due_date || '—'}{overdue ? ' (overdue)' : ''}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${statusChip(item.assignment_status)}`}>
                              {item.assignment_status.replace('_', ' ')}
                            </span>
                            {item.assignment_status !== 'CANCELLED' && (
                              <select
                                value={item.assignment_status === 'MISSED' ? 'MISSED' : item.assignment_status}
                                disabled={updatingStatus}
                                onChange={(e) => changeStatus(item, e.target.value)}
                                title="Change status"
                                className="text-[11px] px-1.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand"
                              >
                                {item.assignment_status === 'MISSED' && <option value="MISSED" disabled>Missed</option>}
                                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedTask(item)}
                            title="View details"
                            className="p-1.5 text-slate-500 hover:text-brand hover:bg-brand-light rounded-lg transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Phones: the same rows as compact cards. */}
          <div className="md:hidden space-y-2">
            {rows.map((item) => {
              const task = item.task || {};
              const source = taskSource(task, task.template?.frequency);
              return (
                <div key={item.assignment_id} className="bg-white rounded-xl border border-slate-200 p-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{task.title}</p>
                    <p className="text-[10px] text-slate-500">
                      {source.label} · due {task.due_date || '—'}
                    </p>
                    <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${statusChip(item.assignment_status)}`}>
                      {item.assignment_status.replace('_', ' ')}
                    </span>
                    {task.hold_until && (
                      <p className="mt-1 text-[10px] font-bold text-amber-800 inline-flex items-center gap-1">
                        <PauseCircle className="w-3 h-3" /> On hold until {task.hold_until}
                        {task.hold_reason ? ` · ${task.hold_reason}` : ''}
                      </p>
                    )}
                  </div>
                  <button onClick={() => setSelectedTask(item)} className="p-2 text-brand" title="View details">
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Showing {(meta.page - 1) * limit + 1}–{Math.min(meta.page * limit, meta.total)} of {meta.total}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={meta.page <= 1}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <span className="font-semibold">Page {meta.page} of {meta.total_pages}</span>
              <button
                onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))}
                disabled={meta.page >= meta.total_pages}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}

      {selectedTask && (
        <TaskDetailsModal
          assignment={selectedTask}
          onClose={() => setSelectedTask(null)}
          onChanged={fetchTasks}
        />
      )}
    </div>
  );
}
