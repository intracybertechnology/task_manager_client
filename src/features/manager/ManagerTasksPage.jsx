import { Modal } from '../../components/ui/dialog';
import { notify, confirmDialog, LoadingSkeleton } from '../../components/ui/feedback';
import FollowupRow from '../../components/ui/followup-row';
import HoldRow from '../../components/ui/hold-row';
import TaskFilters from '../../components/ui/task-filters';
import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { taskApi, managerApi, adminApi, projectApi, libraryApi } from '../../lib/api';
import { formatMinutes } from '../../lib/utils';
import {
  Plus, Minus, Eye, ArrowUpDown, ChevronLeft, ChevronRight, LayoutList, LayoutGrid, Clock, BellRing, FolderKanban, PauseCircle,
} from 'lucide-react';

const priorityChip = (p) =>
  p === 'URGENT' ? 'bg-red-100 text-red-700 border-red-200'
  : p === 'HIGH' ? 'bg-amber-100 text-amber-700 border-amber-200'
  : p === 'LOW' ? 'bg-slate-100 text-slate-700 border-slate-200'
  : 'bg-brand-light text-brand-dark border-brand-light';

const priorityDot = (p) =>
  p === 'URGENT' ? 'bg-red-500' : p === 'HIGH' ? 'bg-amber-500' : p === 'MEDIUM' ? 'bg-brand' : 'bg-slate-300';

// Estimated effort moves in 30-minute steps, the same step as the worklog
// duration, and never goes below 30 minutes. A value that is not on the step
// (one brought in from the library, say) moves to its neighbour on the step
// instead of 30 minutes past itself.
const EFFORT_STEP = 30;
const stepEffort = (minutes, up) => {
  const current = Number(minutes) || EFFORT_STEP;
  return up
    ? Math.floor(current / EFFORT_STEP) * EFFORT_STEP + EFFORT_STEP
    : Math.max(EFFORT_STEP, Math.ceil(current / EFFORT_STEP) * EFFORT_STEP - EFFORT_STEP);
};

// One row = one task. Individual progress is a set of counts, never a single
// status: a shared task has no one status (spec §6.2). Per-person detail is
// behind the eye.
const ProgressChips = ({ p }) => {
  if (!p || p.total === 0) return <span className="text-[10px] text-slate-400">unassigned</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold whitespace-nowrap">
      {p.completed > 0 && <span className="text-emerald-700">✓{p.completed}</span>}
      {p.in_progress > 0 && <span className="text-brand-dark">▸{p.in_progress}</span>}
      {p.todo > 0 && <span className="text-slate-500">○{p.todo}</span>}
      {p.on_hold > 0 && <span className="text-amber-700">‖{p.on_hold}</span>}
      {p.missed > 0 && <span className="text-red-600">!{p.missed}</span>}
      <span className="text-slate-400">/{p.total}</span>
    </span>
  );
};

// Tasks grouped by project. Each group is one table, under a heading with the
// project's name and how many of its tasks are in the current selection. Tasks
// with no project sit in a group of their own at the end.
//
// The groups are built from the rows on this page, not from every task: the
// page count and the "N tasks" total stay those of the whole selection.
const GroupedByProject = ({ rows, onOpen }) => {
  const groups = [];
  const byId = new Map();
  rows.forEach((t) => {
    const key = t.project?.id || null;
    if (!byId.has(key)) {
      const group = { id: key, name: t.project?.name || 'No project', rows: [] };
      byId.set(key, group);
      groups.push(group);
    }
    byId.get(key).rows.push(t);
  });
  // Named projects first, in the order they appear; "No project" last.
  groups.sort((a, b) => (a.id === null) - (b.id === null));

  const cell = 'py-2.5 px-3';
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.id || 'none'} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2">
            <FolderKanban className={`w-4 h-4 ${g.id ? 'text-brand' : 'text-slate-400'}`} />
            <h3 className="text-sm font-bold text-slate-900">{g.name}</h3>
            <span className="text-[11px] text-slate-500">· {g.rows.length} task{g.rows.length === 1 ? '' : 's'}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/60 border-b border-slate-100">
                <tr>
                  <th className={`${cell} font-bold text-slate-500 uppercase tracking-wider`}>Task</th>
                  <th className={`${cell} font-bold text-slate-500 uppercase tracking-wider`}>Priority</th>
                  <th className={`${cell} font-bold text-slate-500 uppercase tracking-wider`}>Date</th>
                  <th className={`${cell} font-bold text-slate-500 uppercase tracking-wider`}>Assignees</th>
                  <th className={`${cell} font-bold text-slate-500 uppercase tracking-wider`}>Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {g.rows.map((task) => (
                  <tr key={task.id} onClick={() => onOpen(task)} className="hover:bg-slate-50 cursor-pointer transition">
                    <td className={`${cell} max-w-[24rem]`}>
                      <p className="font-semibold text-slate-900 truncate">{task.title}</p>
                      {task.held && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800">
                          <PauseCircle className="w-3 h-3" />
                          Held until {task.hold_until}
                        </p>
                      )}
                    </td>
                    <td className={cell}>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${priorityChip(task.priority)}`}>{task.priority}</span>
                    </td>
                    <td className={`${cell} text-slate-600 whitespace-nowrap`}>{task.task_date || task.due_date || '—'}</td>
                    <td className={`${cell} text-slate-600`}>
                      {(task.assignees || []).map((a) => a.employee?.first_name).filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className={cell}><ProgressChips p={task.progress} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
};

export default function ManagerTasksPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [searchParams, setSearchParams] = useSearchParams();

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0, total_pages: 1 });
  const [assignableEmployees, setAssignableEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [library, setLibrary] = useState([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState('table'); // table | cards | grouped
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  // "Follow-ups due": this manager's follow-ups whose date has arrived and that
  // are still waiting to be marked done. Off by default.
  const [followupFilter, setFollowupFilter] = useState(false);

  // Which tasks to show by state. One of the chips above the list. It is a
  // single choice rather than a set of statuses, so there is one control for it
  // and it can never be "half on".
  const [taskView, setTaskView] = useState('all'); // all | open | overdue | held | missed | completed

  // Every taskView except "all" and "overdue" is a status filter. Written in
  // one place, so the chips and the request cannot drift apart.
  const VIEW_STATUSES = {
    open: ['TODO', 'IN_PROGRESS', 'ON_HOLD', 'MISSED'],
    missed: ['MISSED'],
    completed: ['COMPLETED'],
  };

  // The other filters, sent to the server. It applies them before paging, so
  // the table, the page count and the total always agree.
  // Arriving with ?project=<id> (from the Projects page) starts on that project.
  const NO_FILTERS = {
    project_id: null,
    assignee_id: null,
    priority: 'ALL',
    date_from: '',
    date_to: '',
  };
  const [filters, setFilters] = useState(() => {
    const project = searchParams.get('project');
    return project ? { ...NO_FILTERS, project_id: project } : NO_FILTERS;
  });
  const [summary, setSummary] = useState(null);
  const [ignoredAssignee, setIgnoredAssignee] = useState(null);

  const [sort, setSort] = useState('date');
  const [dir, setDir] = useState('desc');
  const [page, setPage] = useState(1);
  const limit = 20;

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');
  const emptyForm = {
    title: '', description: '', project_id: '', priority: 'MEDIUM',
    start_date: '', due_date: '', task_date: '', estimated_minutes: 120, assignee_ids: [],
  };
  const [formData, setFormData] = useState(emptyForm);

  const [selectedTask, setSelectedTask] = useState(null);
  const [commentText, setCommentText] = useState('');
  // The follow-up shown in the popup, kept on its own so saving one does not
  // need the whole task to be fetched again.
  const [popupFollowup, setPopupFollowup] = useState(null);

  // Opening a task, from the list or from a link. The follow-up comes with it.
  const openTask = (task) => {
    setPopupFollowup(task?.followup || null);
    setSelectedTask(task);
  };
  const closeTask = () => {
    setSelectedTask(null);
    setPopupFollowup(null);
  };
  // After a follow-up changes: update the popup, and the list row it belongs to.
  const followupChanged = (followup) => {
    setPopupFollowup(followup);
    setRows((rs) => rs.map((t) => (t.id === followup.task_id ? { ...t, followup } : t)));
    setSelectedTask((t) => (t && t.id === followup.task_id ? { ...t, followup } : t));
  };

  // After a hold changes: the server sends { held, hold_until, hold_reason }.
  // A held task leaves the default list, so the list is read again; that also
  // refreshes the count in the header. The popup is closed, because the row it
  // was opened from may no longer be in the list.
  const holdChanged = async () => {
    closeTask();
    await loadData();
  };

  // Who may hold a task: an admin, or the manager who created it.
  const canHoldTask = (task) => isAdmin || task.created_by === user?.id;

  // Changing any filter, or the chip, starts again from page 1: the old page
  // number may not exist in the narrowed list.
  const changeFilters = (next) => {
    setFilters(next);
    setPage(1);
  };
  const changeTaskView = (v) => {
    setTaskView(v);
    setPage(1);
  };
  const changeFollowups = (on) => {
    setFollowupFilter(on);
    setPage(1);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const viewStatuses = VIEW_STATUSES[taskView] || [];
      const [tasksRes, empRes, projRes] = await Promise.all([
        taskApi.listPaged({
          page, limit, sort, dir,
          ...(filters.project_id ? { project_id: filters.project_id } : {}),
          ...(filters.assignee_id ? { assignee_id: filters.assignee_id } : {}),
          ...(viewStatuses.length ? { statuses: viewStatuses.join(',') } : {}),
          ...(filters.priority !== 'ALL' ? { priority: filters.priority } : {}),
          ...(filters.date_from ? { date_from: filters.date_from } : {}),
          ...(filters.date_to ? { date_to: filters.date_to } : {}),
          ...(taskView === 'overdue' ? { overdue: 'true' } : {}),
          ...(taskView === 'held' ? { held: 'true' } : {}),
          ...(search ? { search } : {}),
          ...(followupFilter ? { followup: 'due' } : {}),
        }),
        isAdmin ? adminApi.getUsers({ is_active: true }) : managerApi.getTeam(),
        projectApi.list(),
      ]);
      setRows(tasksRes.data.items || []);
      setMeta({ page: tasksRes.data.page, total: tasksRes.data.total, total_pages: tasksRes.data.total_pages });
      setSummary(tasksRes.data.summary || null);
      setIgnoredAssignee(tasksRes.data.ignored?.assignee_id || null);
      setAssignableEmployees(isAdmin ? empRes.data.filter((u) => u.role === 'EMPLOYEE' && u.is_active) : empRes.data);
      setProjects(projRes.data);
      libraryApi.list().then((r) => setLibrary(r.data || [])).catch(() => {});
    } catch (err) {
      notify.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, sort, dir, filters, taskView, search, followupFilter, isAdmin]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const openId = searchParams.get('open');
    if (!openId) return;
    (async () => {
      try {
        const res = await taskApi.getById(openId);
        openTask(res.data);
      } catch (err) {
        notify.error(err.message);
      } finally {
        setSearchParams({}, { replace: true });
      }
    })();
  }, [searchParams, setSearchParams]);

  const toggleSort = (field) => {
    if (sort === field) setDir(dir === 'asc' ? 'desc' : 'asc');
    else { setSort(field); setDir('asc'); }
    setPage(1);
  };

  // The server has already applied every filter, so what came back is what is
  // shown. (It used to be filtered by status here, after paging, which left
  // page 1 half empty and hid tasks on later pages.)
  const filtered = rows;

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setFormError('');
    if (formData.assignee_ids.length === 0) {
      setFormError('Please select at least one employee to assign.');
      return;
    }
    try {
      setCreating(true);
      await taskApi.create({
        ...formData,
        project_id: formData.project_id || null,
        start_date: formData.start_date || null,
        task_date: formData.task_date || null,
        due_date: formData.due_date || null,
        estimated_minutes: formData.estimated_minutes ? parseInt(formData.estimated_minutes, 10) : null,
      });
      setShowCreateModal(false);
      setFormData({ ...emptyForm });
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  const toggleAssignee = (empId) =>
    setFormData((prev) => ({
      ...prev,
      assignee_ids: prev.assignee_ids.includes(empId)
        ? prev.assignee_ids.filter((id) => id !== empId)
        : [...prev.assignee_ids, empId],
    }));

  const changeEffort = (up) =>
    setFormData((prev) => ({ ...prev, estimated_minutes: stepEffort(prev.estimated_minutes, up) }));

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedTask) return;
    try {
      await taskApi.addComment(selectedTask.id, commentText);
      setCommentText('');
      const updated = await taskApi.getById(selectedTask.id);
      setSelectedTask(updated.data);
      await loadData();
    } catch (err) {
      notify.error(err.message);
    }
  };

  const SortHeader = ({ field, children }) => (
    <th className="py-3 px-3 font-bold text-slate-500 uppercase tracking-wider">
      <button onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 hover:text-slate-800">
        {children}<ArrowUpDown className={`w-3 h-3 ${sort === field ? 'text-brand' : 'text-slate-300'}`} />
      </button>
    </th>
  );

  // "Showing 1–20 of 48" and the Previous / Next buttons.
  const PageControls = () => (
    <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
      <span>Showing {(meta.page - 1) * limit + 1}–{Math.min(meta.page * limit, meta.total)} of {meta.total}</span>
      <div className="flex items-center gap-2">
        <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={meta.page <= 1}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5" /> Prev</button>
        <span className="font-semibold">Page {meta.page} of {meta.total_pages}</span>
        <button onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))} disabled={meta.page >= meta.total_pages}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 flex items-center gap-1">Next <ChevronRight className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  );

  const input = 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isAdmin ? 'Company Task Assignment & Tracking' : 'Team Task Assignment'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isAdmin
              ? 'Create tasks, assign any company employee, and track progress across all teams'
              : 'Create tasks, assign team members, and monitor independent progress'}
            {' · '}<span className="font-semibold text-slate-700">{meta.total}</span> tasks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            <button onClick={() => setView('table')} title="Table view" className={`p-2 ${view === 'table' ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}><LayoutList className="w-4 h-4" /></button>
            <button onClick={() => setView('cards')} title="Card view" className={`p-2 ${view === 'cards' ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}><LayoutGrid className="w-4 h-4" /></button>
            <button onClick={() => setView('grouped')} title="Grouped by project" className={`p-2 ${view === 'grouped' ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}><FolderKanban className="w-4 h-4" /></button>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-2">
            <Plus className="w-4 h-4" /> Create New Task
          </button>
        </div>
      </div>

      {/* One bar: search, the chips, then project / assignee / priority / date */}
      <TaskFilters
        filters={filters}
        view={taskView}
        followupsDue={followupFilter}
        onChange={changeFilters}
        onView={changeTaskView}
        onFollowups={changeFollowups}
        summary={summary}
        projects={projects}
        assignees={assignableEmployees}
        ignoredAssignee={ignoredAssignee}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onSearch={() => { setSearch(searchInput); setPage(1); }}
      />

      {loading ? <LoadingSkeleton /> : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center">
          <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">
            {followupFilter ? 'No follow-ups due' : `No ${taskView === 'all' ? '' : taskView} tasks found`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {followupFilter
              ? 'Nothing is waiting for you today. Turn off "Follow-ups due" to see every task.'
              : taskView === 'held'
              ? 'Nothing is parked right now. Open a task and choose "Hold" to park one.'
              : 'No tasks match these filters. Try a wider date range, another project, or "Clear all".'}
          </p>
        </div>
      ) : view === 'grouped' ? (
        <GroupedByProject rows={filtered} onOpen={openTask} />
      ) : view === 'table' ? (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <SortHeader field="title">Task</SortHeader>
                    <SortHeader field="priority">Priority</SortHeader>
                    <SortHeader field="date">Date</SortHeader>
                    <th className="py-3 px-3 font-bold text-slate-500 uppercase tracking-wider">Assignees</th>
                    <SortHeader field="progress">Progress</SortHeader>
                    <th className="py-3 px-3 font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((task) => {
                    const names = (task.assignees || []).map((a) => a.employee?.first_name).filter(Boolean);
                    return (
                      <tr key={task.id} onClick={() => openTask(task)} className="hover:bg-slate-50 cursor-pointer transition">
                        <td className="py-2.5 px-3 max-w-[24rem]">
                          <div className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${priorityDot(task.priority)}`} />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {task.title}
                                {/* A follow-up is waiting on this task: a small bell beside it. */}
                                {task.followup && task.followup.status !== 'DONE' && (
                  <BellRing
                    title={`Follow up on ${task.followup.due_date}${task.followup.status === 'NOTIFIED' ? ' (notified)' : ''}`}
                    className="inline w-3 h-3 ml-1.5 -mt-0.5 text-brand align-middle"
                  />
                                )}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">{task.project?.name || task.description}</p>
                              {/* Parked by a manager: say until when, and why. */}
                              {task.held && (
                                <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800">
                                  <PauseCircle className="w-3 h-3" />
                                  Held until {task.hold_until}{task.hold_reason ? ` · ${task.hold_reason}` : ''}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${priorityChip(task.priority)}`}>{task.priority}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{task.task_date || task.due_date || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {names.length === 0 ? '—' : names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : '')}
                        </td>
                        <td className="py-2.5 px-3"><ProgressChips p={task.progress} /></td>
                        <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => openTask(task)} title="View details" className="p-1.5 text-slate-500 hover:text-brand hover:bg-brand-light rounded-lg transition">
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
        </>
      ) : (
        /* Card view: kept for assignee-by-assignee progress at a glance. */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((task) => (
            <div key={task.id} onClick={() => openTask(task)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${priorityChip(task.priority)}`}>{task.priority}</span>
                  {(task.task_date || task.due_date) && <span className="text-[11px] text-slate-500">{task.task_date || task.due_date}</span>}
                </div>
                <h3 className="font-semibold text-slate-900 text-base leading-snug line-clamp-2">{task.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{task.description}</p>
                {task.held && (
                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800">
                    <PauseCircle className="w-3 h-3" />
                    Held until {task.hold_until}{task.hold_reason ? ` · ${task.hold_reason}` : ''}
                  </p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Assignees ({task.assignees?.length || 0})</span>
                  <ProgressChips p={task.progress} />
                </div>
                <div className="space-y-1.5">
                  {(task.assignees || []).map((a) => (
                    <div key={a.id} className="flex items-center justify-between text-xs py-1 px-2 rounded bg-slate-50 border border-slate-100">
                      <span className="font-medium text-slate-800 truncate pr-2">{a.employee?.first_name} {a.employee?.last_name}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : a.status === 'IN_PROGRESS' ? 'bg-brand-light text-brand-dark' : 'bg-slate-200 text-slate-700'}`}>{a.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* The pager, under every view. It used to be under the table only, so
          the card view could never reach page 2. */}
      {!loading && filtered.length > 0 && <PageControls />}

      {/* Create Task Modal — form unchanged from before, only re-rendered below */}
      {showCreateModal && (
        <Modal open onOpenChange={(o) => { if (!o) setShowCreateModal(false); }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Create & Assign Task</h2>
                <p className="text-xs text-slate-500">{isAdmin ? 'Assign to any employee in the company' : 'Select assignees from your team'}</p>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-500 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateTask} className="p-6 overflow-y-auto space-y-4 flex-1">
              {formError && <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs">{formError}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Task Title *</label>
                {library.length > 0 && (
                  <select value="" onChange={(e) => {
                    const item = library.find((l) => l.id === e.target.value);
                    if (!item) return;
                    setFormData((prev) => ({ ...prev, title: item.title, description: item.description || prev.description, project_id: item.project_id || prev.project_id, priority: item.priority || prev.priority, estimated_minutes: item.estimated_minutes || prev.estimated_minutes }));
                  }} className="w-full mb-1.5 px-3 py-2 bg-brand-light/60 border border-brand-light rounded-lg text-xs text-brand-dark font-medium">
                    <option value="">Use a saved task from the library…</option>
                    {library.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                )}
                <input type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className={input} placeholder="e.g. Implement user dashboard charts" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Detailed Instructions *</label>
                <textarea rows={3} required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={input} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Project (Optional)</label>
                  <select value={formData.project_id} onChange={(e) => setFormData({ ...formData, project_id: e.target.value })} className={input}>
                    <option value="">-- No Project --</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Priority *</label>
                  <select value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className={input}>
                    {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Task Date <span className="text-slate-400 normal-case font-normal">(when should this be done?)</span></label>
                <input type="date" value={formData.task_date} onChange={(e) => setFormData({ ...formData, task_date: e.target.value })} className={input} />
                <p className="text-[10px] text-slate-500 mt-1">Leave empty to keep it on their Today list until completed.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Start Date</label>
                  <input type="date" value={formData.start_date} onChange={(e) => setFormData({ ...formData, start_date: e.target.value })} className={input} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Due Date</label>
                  <input type="date" value={formData.due_date} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className={input} />
                </div>
              </div>
              {/* Est. effort: the same 30-minute stepper as the worklog duration. */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Est. Effort:</span>
                <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => changeEffort(false)}
                    aria-label="Subtract 30 minutes"
                    title="Subtract 30 minutes"
                    className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center font-bold shadow-sm transition active:scale-95"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-24 text-center text-sm font-bold text-slate-900 tracking-tight">
                    {formatMinutes(formData.estimated_minutes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => changeEffort(true)}
                    aria-label="Add 30 minutes"
                    title="Add 30 minutes"
                    className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center font-bold shadow-sm transition active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 italic">(Steps: 30m, 60m, 90m, 120m...)</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  {isAdmin ? 'Select Assignees (All Active Employees) *' : 'Select Assignees (Authorized Team Members) *'}
                </label>
                {assignableEmployees.length === 0 ? (
                  <p className="text-xs text-red-500 italic">{isAdmin ? 'No active employees found.' : 'No employees in your scope. Ask an admin to map team members.'}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-200 rounded-xl p-3 bg-slate-50 max-h-36 overflow-y-auto">
                    {assignableEmployees.map((emp) => {
                      const sel = formData.assignee_ids.includes(emp.id);
                      return (
                        <div key={emp.id} onClick={() => toggleAssignee(emp.id)} className={`p-2 rounded-lg border text-xs cursor-pointer flex items-center justify-between ${sel ? 'bg-brand-light border-brand text-brand-dark font-semibold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'}`}>
                          <span className="truncate">{emp.first_name} {emp.last_name}</span>
                          {sel && <span className="text-brand">✓</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
                <span className="text-[11px] text-slate-500 mt-1 block">Selected: {formData.assignee_ids.length} employee(s).</span>
              </div>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                <button type="submit" disabled={creating || formData.assignee_ids.length === 0} className="px-5 py-2 bg-brand hover:bg-brand-dark text-white rounded-xl text-xs font-semibold shadow-sm disabled:opacity-50">
                  {creating ? 'Creating...' : 'Create & Assign Task'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {/* Task Details Modal. The Follow up row sits under the comments: it is the
          manager's own reminder, and is never shown to the people assigned.
          The Hold row is next to it: holding a task is about the people assigned. */}
      {selectedTask && (
        <Modal open onOpenChange={(o) => { if (!o) closeTask(); }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
            <div className="p-6 border-b border-slate-100 flex items-start justify-between">
              <div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border mb-2 inline-block ${priorityChip(selectedTask.priority)}`}>{selectedTask.priority}</span>
                <h2 className="text-xl font-bold text-slate-900">{selectedTask.title}</h2>
                {selectedTask.project && <p className="text-xs text-brand font-medium mt-1">Project: {selectedTask.project.name}</p>}
              </div>
              <button onClick={closeTask} className="text-slate-500 p-1">✕</button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Instructions</h4>
                <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed border border-slate-100">{selectedTask.description}</div>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Individual Assignee Progress</h4>
                <div className="space-y-2">
                  {(selectedTask.assignees || []).map((a) => (
                    <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{a.employee?.first_name} {a.employee?.last_name}</span>
                        <span className="text-[10px] text-slate-500 block">{a.employee?.email}</span>
                      </div>
                      <span className={`font-bold px-2.5 py-1 rounded-lg ${a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : a.status === 'IN_PROGRESS' ? 'bg-brand-light text-brand-dark' : 'bg-slate-200 text-slate-700'}`}>{a.status}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">Comments & Activity</h4>
                <div className="space-y-3 mb-4 max-h-48 overflow-y-auto pr-1">
                  {(selectedTask.comments || []).length > 0 ? selectedTask.comments.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-800">{c.author?.first_name} {c.author?.last_name}</span>
                        <span className="text-slate-500 text-[10px]">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-xs text-slate-600">{c.comment}</p>
                    </div>
                  )) : <p className="text-xs text-slate-500 italic">No comments yet.</p>}
                </div>
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input type="text" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add a comment or directive..." className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs" />
                  <button type="submit" className="px-4 py-2 bg-brand text-white rounded-lg text-xs font-semibold hover:bg-brand-dark">Comment</button>
                </form>
              </div>

              <FollowupRow taskId={selectedTask.id} followup={popupFollowup} onChanged={followupChanged} />

              <HoldRow
                taskId={selectedTask.id}
                task={selectedTask}
                canHold={canHoldTask(selectedTask)}
                onChanged={holdChanged}
              />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
