import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePunch } from '../../context/PunchContext';
import { notify, confirmDialog } from './feedback';
import { formatClock, formatDuration, formatTime } from '../../lib/utils';
import { LogIn, LogOut, Loader2, CalendarCheck } from 'lucide-react';

// Punch In / Punch Out for the person signed in. Employees and managers only;
// admins do not punch, so for them this renders nothing.
//
// What shows, by state:
//   not punched in            [Punch In]
//   punched in, working       Punched in 09:02   00:05:12   [Punch Out]
//   punched out               Today 8h 52m   (Punch In greyed out)
//   off day, absent, closed   a label saying why (no button)
//
// The state comes from the shared PunchContext, so the once-a-day popup and the
// Today tab always show the same as this. The ticking number is a display: the
// server records the punches and works out the duration.

const buttonBase = 'flex items-center gap-1.5 text-xs font-semibold rounded-lg shadow-sm transition whitespace-nowrap disabled:opacity-50';
const primary = `${buttonBase} text-white bg-brand hover:bg-brand-dark px-3 py-1.5`;
const outline = `${buttonBase} text-brand-dark border border-brand bg-white hover:bg-brand-light px-2.5 py-1`;
const label = 'flex items-center gap-1.5 text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap';

export function PunchInButton({ onDone, className = primary, label: text = 'Punch In' }) {
  const { punchIn } = usePunch();
  const [sending, setSending] = React.useState(false);

  const click = async () => {
    const confirmed = await confirmDialog('Punch in now? Your time at the office is counted from this moment.');
    if (!confirmed) return;
    try {
      setSending(true);
      await punchIn();
      notify.success('Punched in. Your timer has started.');
      onDone?.();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <button type="button" onClick={click} disabled={sending} className={className}>
      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
      {sending ? 'Punching in…' : text}
    </button>
  );
}

export function PunchOutButton({ onDone, className = outline, label: text = 'Punch Out' }) {
  const { punchOut, elapsedSeconds } = usePunch();
  const [sending, setSending] = React.useState(false);

  const click = async () => {
    const soFar = elapsedSeconds !== null ? formatClock(elapsedSeconds) : '';
    const confirmed = await confirmDialog(
      `Punch out now?${soFar ? ` This will record ${soFar} for today.` : ''} You cannot punch in again today.`
    );
    if (!confirmed) return;
    try {
      setSending(true);
      await punchOut();
      notify.success('Punched out. Your time for today has been recorded.');
      onDone?.();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <button type="button" onClick={click} disabled={sending} className={className}>
      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
      {sending ? 'Punching out…' : text}
    </button>
  );
}

// The running clock. Updates once a second through the context.
export function PunchTimer() {
  const { elapsedSeconds, session } = usePunch();
  if (elapsedSeconds === null) return null;
  return (
    <span
      className="tabular-nums text-sm font-bold text-brand-dark bg-brand-light border border-brand-light rounded-lg px-2.5 py-1 whitespace-nowrap"
      title={`Punched in at ${formatTime(session?.punched_in_at)}. Breaks are included.`}
    >
      {formatClock(elapsedSeconds)}
    </span>
  );
}

// Why there is no button: the day is an off day, the person is absent, or
// punch-in is closed. Says which, so nobody is left guessing.
function ClosedLabel({ today }) {
  let text = 'Punch in closed';
  if (today?.is_off_day) text = 'Off day · no punch';
  else if (today?.status === 'LEAVE') text = 'On leave today';
  else if (today?.status === 'HALF_DAY') text = 'Half day today';
  else if (today?.status === 'ABSENT') text = 'Absent · admin only';
  return (
    <span className={label} title={today?.status === 'ABSENT' ? 'Only an admin can change this.' : undefined}>
      <CalendarCheck className="w-3.5 h-3.5" />
      {text}
    </span>
  );
}

// The whole control for the header.
export default function PunchButton() {
  const { user } = useAuth();
  const punch = usePunch();
  const canPunch = user?.role === 'EMPLOYEE' || user?.role === 'MANAGER';
  if (!canPunch) return null;
  return <PunchControl punch={punch} />;
}

// The control, given its state. Kept separate so the popup and the Today tab
// can show the same thing in their own layout.
export function PunchControl({ punch, compact = false }) {
  const { loading, today, session, status, canPunchIn } = punch;

  if (loading) return <Loader2 className="w-4 h-4 animate-spin text-slate-400" aria-label="Loading" />;
  if (!today) return null; // silent: the header must never break the app

  // Still working: the time since punch-in, and the way out.
  if (status === 'OPEN') {
    return (
      <div className="flex items-center gap-2 min-w-0">
        {!compact && (
          <span className="hidden lg:inline text-xs text-slate-500 whitespace-nowrap" title="Punch-in time">
            In {formatTime(session.punched_in_at)}
          </span>
        )}
        <PunchTimer />
        <PunchOutButton />
      </div>
    );
  }

  // Finished for today: show the total. The button stays, greyed out, so it is
  // clear why nothing can be done.
  if (status === 'COMPLETE') {
    return (
      <div className="flex items-center gap-2 min-w-0" title={`Punched in at ${formatTime(session.punched_in_at)}, out at ${formatTime(session.punched_out_at)}.`}>
        <span className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
          <CalendarCheck className="w-3.5 h-3.5" />
          {!compact && <span className="hidden lg:inline">Today </span>}
          {formatDuration(session.duration_seconds)}
        </span>
        {!compact && (
          <button type="button" disabled title="You have punched out for today. You can punch in again tomorrow." className={`${primary} opacity-50 cursor-not-allowed`}>
            <LogIn className="w-3.5 h-3.5" />
            Punch In
          </button>
        )}
      </div>
    );
  }

  // A day that ended without a punch-out. Seen only if yesterday's state is
  // still showing; the label explains it.
  if (status === 'MISSED_PUNCH') {
    return (
      <span className={label} title="You punched in but did not punch out, so no time was recorded for this day.">
        <CalendarCheck className="w-3.5 h-3.5" />
        Miss-punch
      </span>
    );
  }

  // No session: offer Punch In, or say why not.
  if (!canPunchIn) return <ClosedLabel today={today} />;
  return <PunchInButton />;
}
