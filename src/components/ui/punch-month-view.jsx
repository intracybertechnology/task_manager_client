import React from 'react';
import {
  formatDuration, formatTime, monthLabel, weekdayShort, longDate, monthsBefore,
} from '../../lib/utils';
import { CalendarCheck, CalendarX, AlertTriangle, Coffee, Sun, Clock, ChevronLeft, ChevronRight } from 'lucide-react';

// The month view of punch times, shared by My Attendance (employees and
// managers) and Attendance History (admins, for one person).
//
// One row per day, newest first, showing the punch-in, the punch-out and the
// time at office, with the day's status. Above the rows, a summary of the month.
//
// A miss-punch has NO time: it was never punched out, so no duration was ever
// calculated. It is shown as a label and counted on its own, never as zero hours.

// How a day is described. `punch_status` is OPEN | COMPLETE | MISSED_PUNCH | null.
const dayKind = (day) => {
  if (day.attendance_status === 'OFF') return { key: 'off', label: 'Off day', icon: Sun, cls: 'bg-slate-100 text-slate-500 border-slate-200' };
  if (day.attendance_status === 'LEAVE') return { key: 'leave', label: 'Leave', icon: Coffee, cls: 'bg-amber-50 text-amber-700 border-amber-200' };
  if (day.attendance_status === 'HALF_DAY') return { key: 'half', label: 'Half day', icon: Coffee, cls: 'bg-orange-50 text-orange-700 border-orange-200' };
  if (day.punch_status === 'COMPLETE') return { key: 'complete', label: 'Complete', icon: CalendarCheck, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (day.punch_status === 'MISSED_PUNCH') return { key: 'missed', label: 'Miss-punch', icon: AlertTriangle, cls: 'bg-red-50 text-red-700 border-red-200' };
  if (day.punch_status === 'OPEN') return { key: 'open', label: 'Punched in', icon: Clock, cls: 'bg-brand-light text-brand-dark border-brand-light' };
  if (day.attendance_status === 'PRESENT') return { key: 'present', label: 'Present', icon: CalendarCheck, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (day.attendance_status === 'ABSENT') return { key: 'absent', label: 'Absent', icon: CalendarX, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  return { key: 'none', label: 'Not recorded', icon: CalendarX, cls: 'bg-slate-50 text-slate-400 border-slate-100' };
};

// Previous and next month. `max` stops it at a month that has not happened.
// The step is a number of months, so year boundaries are handled in one place.
export function MonthStepper({ month, onMonth, min = null, max = null }) {
  const shift = (n) => onMonth(monthsBefore(month, -n));
  const atMin = min && month <= min;
  const atMax = max && month >= max;
  return (
    <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => shift(-1)}
        disabled={atMin}
        aria-label="Previous month"
        className="p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="px-3 text-sm font-semibold text-slate-800 whitespace-nowrap min-w-[10rem] text-center">
        {monthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => shift(1)}
        disabled={atMax}
        aria-label="Next month"
        className="p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

const Stat = ({ label, value, tone = 'text-slate-900' }) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
    <p className={`text-xl font-black mt-1 ${tone}`}>{value}</p>
  </div>
);

export function MonthSummary({ summary }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <Stat label="Days present" value={summary.present} tone="text-emerald-600" />
      <Stat label="Complete days" value={summary.complete} tone="text-emerald-700" />
      <Stat label="Miss-punches" value={summary.missed_punch} tone={summary.missed_punch > 0 ? 'text-red-600' : 'text-slate-900'} />
      <Stat label="Absent" value={summary.absent} tone={summary.absent > 0 ? 'text-slate-700' : 'text-slate-900'} />
      <Stat label="Leave / half day" value={summary.leave + summary.half_day} />
      <Stat label="Time at office" value={formatDuration(summary.total_seconds)} tone="text-brand-dark" />
    </div>
  );
}

const time = (v) => (v ? formatTime(v) : '—');

function DayRow({ day }) {
  const kind = dayKind(day);
  const Icon = kind.icon;
  const isToday = day.is_today;
  return (
    <tr className={`hover:bg-slate-50 transition ${isToday ? 'bg-brand-light/30' : ''}`}>
      <td className="py-2.5 px-4 whitespace-nowrap">
        <p className="text-xs font-semibold text-slate-900">{longDate(day.date)}</p>
        <p className="text-[10px] text-slate-500">
          {weekdayShort(day.date)}
          {isToday && <span className="ml-1 font-bold text-brand">· today</span>}
        </p>
      </td>
      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">{time(day.punched_in_at)}</td>
      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
        {day.punch_status === 'OPEN' ? (
          <span className="text-brand-dark font-semibold">Still working</span>
        ) : (
          time(day.punched_out_at)
        )}
      </td>
      <td className="py-2.5 px-4 text-xs font-bold text-slate-900 whitespace-nowrap">
        {day.punch_status === 'COMPLETE' ? formatDuration(day.duration_seconds) : <span className="text-slate-300 font-medium">—</span>}
      </td>
      <td className="py-2.5 px-4">
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${kind.cls}`}>
          <Icon className="w-3 h-3" />
          {kind.label}
        </span>
      </td>
    </tr>
  );
}

// Phones: the same row as a card.
function DayCard({ day }) {
  const kind = dayKind(day);
  const Icon = kind.icon;
  return (
    <div className={`bg-white rounded-xl border border-slate-200 p-3 shadow-sm ${day.is_today ? 'border-brand' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900">
          {longDate(day.date)}
          <span className="text-slate-400 font-medium"> · {weekdayShort(day.date)}</span>
          {day.is_today && <span className="ml-1 font-bold text-brand">· today</span>}
        </p>
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${kind.cls}`}>
          <Icon className="w-3 h-3" />
          {kind.label}
        </span>
      </div>
      {(day.punched_in_at || day.punch_status === 'COMPLETE') && (
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">In</p>
            <p className="text-xs font-semibold text-slate-800">{time(day.punched_in_at)}</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Out</p>
            <p className="text-xs font-semibold text-slate-800">
              {day.punch_status === 'OPEN' ? <span className="text-brand-dark">working</span> : time(day.punched_out_at)}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Time</p>
            <p className="text-xs font-semibold text-slate-800">
              {day.punch_status === 'COMPLETE' ? formatDuration(day.duration_seconds) : '—'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const NOTE = {
  missed: 'A miss-punch means you punched in but did not punch out, so no time was recorded for that day.',
};

// `note`: which explanation to show under the table, if any.
export default function MonthView({ data, note = null }) {
  const days = data?.days || [];
  const summary = data?.summary || {};
  const needsNote = note && days.some((d) => dayKind(d).key === note);
  const today = data?.today;

  return (
    <div className="space-y-5">
      <MonthSummary summary={summary} />

      {days.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-600 font-medium">Nothing recorded for this month yet.</p>
        </div>
      ) : (
        <>
          {/* Desktop: a table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Date</th>
                  <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Punch In</th>
                  <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Punch Out</th>
                  <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Time at office</th>
                  <th className="py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Mark today's row, without trusting the browser's date. */}
                {days.map((d) => (
                  <DayRow key={d.date} day={{ ...d, is_today: Boolean(today) && d.date === today }} />
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: cards */}
          <div className="md:hidden space-y-2">
            {days.map((d) => (
              <DayCard key={d.date} day={{ ...d, is_today: Boolean(today) && d.date === today }} />
            ))}
          </div>

          {needsNote && (
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-amber-500" />
              {NOTE[note]}
            </p>
          )}
        </>
      )}
    </div>
  );
}
