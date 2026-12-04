import React, { useEffect, useState } from 'react';
import { attendanceApi } from '../../lib/api';
import { notify, LoadingSkeleton } from '../../components/ui/feedback';
import MonthView, { MonthStepper } from '../../components/ui/punch-month-view';
import { usePunch } from '../../context/PunchContext';
import { monthsBefore, monthOf } from '../../lib/utils';
import { CalendarCheck } from 'lucide-react';

// My Attendance: the signed-in person's punch times, one month at a time.
// For employees and managers. The rows are drawn by the shared month view.
//
// The current month opens by default, and later months cannot be opened, since
// there is nothing to show for a month that has not happened.
//
// Which month is showing is kept as a number of months back from the current
// one, not as a date. The current month comes from the server (through the
// shared punch state), so no date has to be kept in step with anything.

export default function MyAttendancePage() {
  // The server's date for "today". The browser's own date is not used: it can
  // be a day out near midnight, or simply wrong.
  const { today, loading: stateLoading, refresh } = usePunch();
  const thisMonth = monthOf(today?.date) ?? null;
  const [back, setBack] = useState(0);
  const month = monthsBefore(thisMonth, back);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // Changed to make a load run again, for "Try again".
  const [attempt, setAttempt] = useState(0);

  // The month is derived, so if the server's date arrives after the first
  // render, this runs again with the right month. Nothing stored to sync.
  useEffect(() => {
    if (!month) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setFailed(false);
        const res = await attendanceApi.getMyHistory(month);
        if (!cancelled) setData(res.data);
      } catch (err) {
        // Say so, rather than showing an empty month as if nothing was recorded.
        if (!cancelled) {
          setFailed(true);
          notify.error(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [month, attempt]);

  const go = (nextMonth) => {
    if (!thisMonth || !nextMonth || nextMonth > thisMonth) return; // no future months
    const [y, m] = thisMonth.split('-').map(Number);
    const [ny, nm] = nextMonth.split('-').map(Number);
    setBack(Math.max(0, (y - ny) * 12 + (m - nm)));
  };

  // Retrying: load the shared state again (for the date), and the month again.
  const retry = () => {
    setAttempt((n) => n + 1);
    if (!thisMonth) refresh().catch(() => {});
  };

  const waitingForDate = !thisMonth && stateLoading;
  const noDate = !thisMonth && !stateLoading;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-brand" />
            My Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Your punch in and punch out times, day by day. Breaks are included in the time at office.
          </p>
        </div>
        <MonthStepper month={month || ''} onMonth={go} max={thisMonth || undefined} />
      </div>

      {waitingForDate || (month && loading) ? (
        <LoadingSkeleton />
      ) : noDate || failed ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-600 font-medium">Your attendance could not be loaded.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-dark rounded-lg transition"
          >
            Try again
          </button>
        </div>
      ) : (
        <MonthView data={data} note="missed" />
      )}
    </div>
  );
}
