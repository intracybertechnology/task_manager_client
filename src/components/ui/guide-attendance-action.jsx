import React, { useEffect, useState } from 'react';
import { attendanceApi } from '../../lib/api';
import { notify } from './feedback';
import { CalendarCheck, Loader2 } from 'lucide-react';

// The "mark yourself present" control used inside the welcome guide.
// It reads and marks exactly what the header button does, so the two can
// never disagree. A new person can do the first step without leaving the guide.
export default function GuideAttendanceAction() {
  const [state, setState] = useState(null);
  const [sending, setSending] = useState(false);

  const load = () =>
    attendanceApi
      .getMyToday()
      .then((res) => setState(res.data))
      .catch(() => setState(null)); // silent: the header button still works

  useEffect(() => {
    load();
  }, []);

  if (!state) return null;

  if (state.marked_at) {
    const time = new Date(state.marked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CalendarCheck className="w-4 h-4 flex-shrink-0" />
        You are marked present for today, at {time}.
      </p>
    );
  }

  if (!state.can_mark) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <CalendarCheck className="w-4 h-4 flex-shrink-0" />
        {state.is_off_day
          ? 'Today is an off day, so there is nothing to mark.'
          : 'Attendance is closed for today. Only an admin can change it now.'}
      </p>
    );
  }

  const mark = async () => {
    setSending(true);
    try {
      await attendanceApi.markMe();
      notify.success('Marked present for today.');
    } catch (err) {
      notify.error(err.message);
    } finally {
      // Re-read either way: on success it shows the mark, on refusal it shows why.
      await load();
      setSending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={mark}
      disabled={sending}
      className="flex items-center gap-1.5 px-3 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
    >
      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarCheck className="w-3.5 h-3.5" />}
      {sending ? 'Marking…' : 'Mark Present now'}
    </button>
  );
}
