import React, { useEffect, useState } from 'react';
import { managerApi } from '../../lib/api';
import { formatDuration, formatTime } from '../../lib/utils';
import { CalendarCheck, RefreshCw } from 'lucide-react';

// "Punch times today" for a manager's team: who has punched in, who is still
// working, who has punched out, and the time at office so far.
//
// It loads on its own, so that if it fails the rest of the dashboard is not
// affected. People who have not punched in today are shown as "Not yet".
//
// Breaks are included in the time shown. A manager sees their team only.

const kindOf = (p) => {
  if (p.punch_status === 'COMPLETE') return { label: 'Punched out', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (p.punch_status === 'OPEN') return { label: 'Working', cls: 'bg-brand-light text-brand-dark border-brand-light' };
  if (p.punch_status === 'MISSED_PUNCH') return { label: 'Miss-punch', cls: 'bg-red-50 text-red-700 border-red-200' };
  return { label: 'Not yet', cls: 'bg-slate-100 text-slate-500 border-slate-200' };
};

const time = (v) => (v ? formatTime(v) : '—');

const Cell = ({ label, value }) => (
  <div>
    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
    <p className="text-xs font-semibold text-slate-800">{value}</p>
  </div>
);

export default function TeamPunchTimes() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  // Starts as "loading", which is already the truth on first show.
  const [loading, setLoading] = useState(true);
  // Changed to make the load run again, for Refresh and Try again.
  const [attempt, setAttempt] = useState(0);

  // Load the team's punches. First show, and again whenever `attempt` changes.
  // State is only set after the request has answered, never before it.
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await managerApi.getTeamPunches();
        if (cancelled) return;
        setData(res.data);
        setFailed(false);
      } catch {
        // Shown in the panel itself. The rest of the page is not affected.
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = () => {
    // A refresh shows the loading state again, from the click.
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  const people = data?.people || [];
  const working = people.filter((p) => p.punch_status === 'OPEN').length;
  const done = people.filter((p) => p.punch_status === 'COMPLETE').length;
  const notYet = people.filter((p) => !p.punch_status).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-brand" /> Punch Times Today
        </h2>
        {!loading && (
          <button type="button" onClick={reload} aria-label="Refresh punch times" className="p-1.5 text-slate-400 hover:text-brand transition rounded-lg">
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-slate-400 italic py-2">Loading…</p>
      ) : failed ? (
        <p className="text-xs text-slate-500 italic py-2">
          Punch times could not be loaded.{' '}
          <button type="button" onClick={reload} className="text-brand hover:underline font-semibold not-italic">
            Try again
          </button>
        </p>
      ) : people.length === 0 ? (
        <p className="text-xs text-slate-500 italic py-2">
          No employees currently mapped to your management scope. Ask an administrator to assign team members.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-4 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-brand-light border border-brand-light font-semibold text-brand-dark">
              Working: {working}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 font-semibold text-emerald-700">
              Punched out: {done}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 font-semibold text-slate-600">
              Not yet: {notYet}
            </span>
          </div>

          {/* Desktop: a table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 font-bold">Employee</th>
                  <th className="py-3 px-4 font-bold">Punch In</th>
                  <th className="py-3 px-4 font-bold">Punch Out</th>
                  <th className="py-3 px-4 font-bold">Time at office</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {people.map((p) => {
                  const k = kindOf(p);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {p.first_name} {p.last_name}
                        {p.department && <span className="text-[10px] text-slate-500 block font-normal">{p.department}</span>}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{time(p.punched_in_at)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">{p.punch_status === 'OPEN' ? '—' : time(p.punched_out_at)}</td>
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                        {p.punch_status === 'COMPLETE' ? formatDuration(p.duration_seconds) : <span className="text-slate-300 font-medium">—</span>}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${k.cls}`}>{k.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Phones: one card per person */}
          <div className="sm:hidden space-y-2">
            {people.map((p) => {
              const k = kindOf(p);
              return (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">
                      {p.first_name} {p.last_name}
                    </p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${k.cls}`}>{k.label}</span>
                  </div>
                  {p.punch_status ? (
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <Cell label="In" value={time(p.punched_in_at)} />
                      <Cell label="Out" value={p.punch_status === 'OPEN' ? '—' : time(p.punched_out_at)} />
                      <Cell label="Time" value={p.punch_status === 'COMPLETE' ? formatDuration(p.duration_seconds) : '—'} />
                    </div>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-400 italic">Has not punched in today.</p>
                  )}
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-[11px] text-slate-400">Breaks are included in the time at office.</p>
        </>
      )}
    </div>
  );
}
