import React from 'react';
import { Search, X, BellRing } from 'lucide-react';

// One bar above the manager's task list: search, then the summary chips, then
// the other filters.
//
// Every filter is sent to the server, which applies it before paging. So the
// table, the page count and the "N tasks" total always agree.
//
// The chips are the one way to choose which tasks you see by state. There is
// no second row of status buttons: the chips cover what people ask for, and two
// controls that look alike but do different things only confuse.
//
//   All        everything
//   Open       to do, in progress, on hold or missed
//   Overdue    past its day and still open
//   Held       parked by a manager until a later day
//   Missed     marked missed by the 23:10 job
//   Completed  finished
//
// "Held" is deliberately not called "On hold". "On hold" is a status an
// employee sets on their own task and it changes nothing else; "Held" is the
// manager parking a task, which takes it off the list until its day.
//
// The counts describe what is currently selected (by project, assignee and
// search). They do not change when a chip narrows the list, so they stay steady
// while you work. Clicking the active chip again goes back to All.
//
// props
//   filters         { project_id, assignee_id, priority, date_from, date_to }
//   view            'all' | 'open' | 'overdue' | 'held' | 'missed' | 'completed'
//   followupsDue    boolean
//   onChange(next)   called with the whole filters object to replace it
//   onView(v)       called with the new view
//   onFollowups(b)  called with the new follow-ups setting
//   summary         { total, open, completed, missed, overdue, held } from the server, or null
//   projects        [{ id, name }]
//   assignees       [{ id, first_name, last_name }]
//   ignoredAssignee the assignee id asked for but not allowed, or null

const selectClass =
  'px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 max-w-[13rem]';

// The chips, in order. The class names are written out in full: Tailwind only
// makes CSS for names it can read in the source, so a name built from a
// variable would not work.
const CHIPS = [
  { id: 'all', label: 'All', count: 'total', active: 'bg-slate-800 border-slate-800 text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100', badge: 'bg-slate-100 text-slate-600' },
  { id: 'open', label: 'Open', count: 'open', active: 'bg-brand border-brand text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50', badge: 'bg-slate-100 text-slate-600' },
  { id: 'overdue', label: 'Overdue', count: 'overdue', active: 'bg-red-600 border-red-600 text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-red-50 hover:border-red-200', badge: 'bg-red-50 text-red-700' },
  { id: 'held', label: 'Held', count: 'held', active: 'bg-amber-500 border-amber-500 text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200', badge: 'bg-amber-50 text-amber-700' },
  { id: 'missed', label: 'Missed', count: 'missed', active: 'bg-orange-600 border-orange-600 text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-orange-50 hover:border-orange-200', badge: 'bg-orange-50 text-orange-700' },
  { id: 'completed', label: 'Completed', count: 'completed', active: 'bg-emerald-600 border-emerald-600 text-white', idle: 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-200', badge: 'bg-emerald-50 text-emerald-700' },
];

// Today's date in the browser, as YYYY-MM-DD.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function TaskFilters({
  filters, view, followupsDue, onChange, onView, onFollowups, summary, projects, assignees, ignoredAssignee,
  searchInput, onSearchInput, onSearch,
}) {
  const set = (patch) => onChange({ ...filters, ...patch });

  const hasRange = Boolean(filters.date_from || filters.date_to);
  const activeCount =
    (view !== 'all' ? 1 : 0) +
    (filters.project_id ? 1 : 0) +
    (filters.assignee_id ? 1 : 0) +
    (filters.priority && filters.priority !== 'ALL' ? 1 : 0) +
    (hasRange ? 1 : 0) +
    (followupsDue ? 1 : 0);

  const s = summary || {};

  // A quick date range ending today. `days` is how many days back to start:
  // 1 is today only, 8 is today and the seven days before it.
  const quickRange = (days) => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    set({ date_from: iso(from), date_to: iso(to) });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-3">
      {/* Search and follow-ups */}
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => { e.preventDefault(); onSearch(); }}
          className="flex items-center gap-1.5 flex-1 min-w-[200px]"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              value={searchInput}
              onChange={(e) => onSearchInput(e.target.value)}
              placeholder="Search tasks by title or description"
              className="w-full pl-8 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <button type="submit" className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold">Search</button>
        </form>
        <button
          type="button"
          onClick={() => onFollowups(!followupsDue)}
          aria-pressed={followupsDue}
          title="Tasks with a follow-up due today or overdue, still waiting to be marked done"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
            followupsDue ? 'bg-brand text-white border-brand' : 'bg-white border-slate-200 text-slate-700 hover:bg-brand-light'
          }`}
        >
          <BellRing className="w-3.5 h-3.5" /> Follow-ups due
        </button>
      </div>

      {/* The chips: the one way to choose tasks by state */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Which tasks to show">
        {CHIPS.map((c) => {
          const on = view === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onView(on ? 'all' : c.id)}
              aria-pressed={on}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${on ? c.active : c.idle}`}
            >
              {c.label}
              {typeof s[c.count] === 'number' && (
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${on ? 'bg-white/20 text-white' : c.badge}`}>
                  {s[c.count]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Project, assignee, priority and date */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Project"
          value={filters.project_id || ''}
          onChange={(e) => set({ project_id: e.target.value || null })}
          className={selectClass}
        >
          <option value="">Any project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        <select
          aria-label="Assignee"
          value={filters.assignee_id || ''}
          onChange={(e) => set({ assignee_id: e.target.value || null })}
          className={selectClass}
        >
          <option value="">Any assignee</option>
          {assignees.map((a) => (
            <option key={a.id} value={a.id}>
              {a.first_name} {a.last_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Priority"
          value={filters.priority || 'ALL'}
          onChange={(e) => set({ priority: e.target.value })}
          className={selectClass}
        >
          <option value="ALL">Any priority</option>
          {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
            <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={filters.date_from || ''}
            onChange={(e) => set({ date_from: e.target.value })}
            className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700"
          />
          <span className="text-slate-400 text-xs">to</span>
          <input
            type="date"
            aria-label="To date"
            value={filters.date_to || ''}
            onChange={(e) => set({ date_to: e.target.value })}
            className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700"
          />
          <button type="button" onClick={() => quickRange(1)} className="px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">
            Today
          </button>
          <button type="button" onClick={() => quickRange(8)} className="px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">
            Last 7 days
          </button>
        </div>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange({ ...filters, project_id: null, assignee_id: null, priority: 'ALL', date_from: '', date_to: '' });
              onView('all');
              onFollowups(false);
            }}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Clear all ({activeCount})
          </button>
        )}
      </div>

      {ignoredAssignee && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          That person is not in your team, so the assignee filter was not applied.
        </p>
      )}
    </div>
  );
}
