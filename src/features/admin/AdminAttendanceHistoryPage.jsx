import React, { useEffect, useState } from 'react';
import { attendanceApi, adminApi } from '../../lib/api';
import { notify, LoadingSkeleton } from '../../components/ui/feedback';
import MonthView, { MonthStepper } from '../../components/ui/punch-month-view';
import { formatDuration, monthOf } from '../../lib/utils';
import { CalendarCheck, Users, Search } from 'lucide-react';

// Attendance History (admin): punch times for the company, a month at a time.
//
// Two ways to look:
//   everyone   one row per person: complete days, miss-punches and the total
//              time at office, so a whole team can be scanned
//   one person the days of the month, the same view as My Attendance
//
// The people come from the admin user list; an admin can also filter by
// department. An admin cannot change a punch on this page.

const inputClass =
  'px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand';

const Cell = ({ label, value }) => (
  <div>
    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
    <p className="text-xs font-semibold text-slate-800">{value}</p>
  </div>
);

export default function AdminAttendanceHistoryPage() {
  // Which month is showing. null means "the current month": the month is not
  // worked out from the browser's clock, which can be a day out near midnight
  // or simply wrong. The request goes out without a month and the server uses
  // its own date, then says which date that was.
  const [month, setMonth] = useState(null);
  // The server's date for "today", taken from the first answer. It is what the
  // month stepper uses to stop at the current month.
  const [serverToday, setServerToday] = useState(null);
  const thisMonth = monthOf(serverToday);

  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [people, setPeople] = useState([]); // per-person totals for the month
  const [person, setPerson] = useState(null); // the chosen person, for one person's days
  const [personData, setPersonData] = useState(null); // their month
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');

  useEffect(() => {
    // Departments for the filter, once.
    let cancelled = false;
    adminApi
      .getDepartments()
      .then((res) => {
        if (!cancelled) setDepartments(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load for whoever is chosen: one person's days, or everyone's totals.
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const params = {};
        if (month) params.month = month; // left out: the server uses its own month
        if (departmentId) params.department_id = departmentId;
        if (person) params.employee_id = person.id;
        const res = await attendanceApi.getAttendanceHistory(params);
        if (cancelled) return;
        // Every answer carries the server's date.
        if (res.data?.today) setServerToday(res.data.today);
        if (person) {
          setPersonData(res.data);
        } else {
          setPeople(res.data.people || []);
        }
      } catch (err) {
        if (!cancelled) {
          setFailed(true);
          notify.error(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [month, departmentId, person, attempt]);

  const choose = (p) => {
    setPerson(p);
    setPersonData(null);
    setLoading(true);
  };

  const closePerson = () => {
    setPerson(null);
    setPersonData(null);
    setLoading(true);
  };

  const retry = () => setAttempt((n) => n + 1);

  // The month stepper. It cannot go past the current month.
  const goMonth = (next) => {
    if (!thisMonth || next > thisMonth) return;
    setMonth(next);
    setLoading(true);
  };

  const shown = people.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.first_name} ${p.last_name} ${p.email}`.toLowerCase().includes(q);
  });

  // The four figures above the list describe what the list is showing, so they
  // are totals of the people who match the search, not of everyone.
  const totals = shown.reduce(
    (a, p) => ({
      complete: a.complete + p.complete,
      missed: a.missed + p.missed_punch,
      open: a.open + p.open,
      seconds: a.seconds + (p.total_seconds || 0),
    }),
    { complete: 0, missed: 0, open: 0, seconds: 0 }
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-brand" />
            Attendance History
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {person
              ? `${person.first_name} ${person.last_name} · punch in and punch out times`
              : 'Punch times for everyone, a month at a time. Choose a person to see their days.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {person && (
            <button type="button" onClick={closePerson} className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition">
              ← Everyone
            </button>
          )}
          <MonthStepper month={month || thisMonth || ''} onMonth={goMonth} max={thisMonth || undefined} />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : failed ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-600 font-medium">The attendance history could not be loaded.</p>
          <button type="button" onClick={retry} className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-dark rounded-lg transition">
            Try again
          </button>
        </div>
      ) : person ? (
        <MonthView data={personData} note="missed" />
      ) : (
        <>
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email"
                className={`${inputClass} w-full pl-8`}
              />
            </div>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={inputClass} aria-label="Filter by department">
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* The month across everyone */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">People</p>
              <p className="text-xl font-black mt-1 text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-brand" /> {shown.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Complete days</p>
              <p className="text-xl font-black mt-1 text-emerald-700">{totals.complete}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Miss-punches</p>
              <p className={`text-xl font-black mt-1 ${totals.missed > 0 ? 'text-red-600' : 'text-slate-900'}`}>{totals.missed}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Time at office</p>
              <p className="text-xl font-black mt-1 text-brand-dark">{formatDuration(totals.seconds)}</p>
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-600 font-medium">No people to show.</p>
            </div>
          ) : (
            <>
              {/* Desktop: a table */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Person</th>
                      <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Department</th>
                      <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right">Complete days</th>
                      <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right">Miss-punches</th>
                      <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right">Time at office</th>
                      <th className="py-3 px-4" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((p) => (
                      <tr key={p.id} onClick={() => choose(p)} className="hover:bg-slate-50 cursor-pointer transition">
                        <td className="py-3 px-4">
                          <p className="text-xs font-semibold text-slate-900">
                            {p.first_name} {p.last_name}
                          </p>
                          <p className="text-[10px] text-slate-500">{p.email}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{p.department || '—'}</td>
                        <td className="py-3 px-4 text-xs font-bold text-slate-800 text-right">{p.complete}</td>
                        <td className={`py-3 px-4 text-xs font-bold text-right ${p.missed_punch > 0 ? 'text-red-600' : 'text-slate-800'}`}>
                          {p.missed_punch}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold text-slate-800 text-right">{formatDuration(p.total_seconds)}</td>
                        <td className="py-3 px-4 text-right">
                          <span className="text-[10px] font-semibold text-brand">View days →</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Phones: a card per person */}
              <div className="md:hidden space-y-2">
                {shown.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => choose(p)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white shadow-sm active:bg-slate-50 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        {p.first_name} {p.last_name}
                      </p>
                      <span className="text-[10px] font-semibold text-brand">View days →</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <Cell label="Complete" value={p.complete} />
                      <Cell label="Miss-punch" value={p.missed_punch} />
                      <Cell label="Time" value={formatDuration(p.total_seconds)} />
                    </div>
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-slate-500">
                A miss-punch means the person punched in but did not punch out, so no time was recorded for that day. Time at office includes breaks.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
