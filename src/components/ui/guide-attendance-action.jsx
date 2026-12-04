import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePunch } from '../../context/PunchContext';
import { PunchInButton, PunchOutButton, PunchTimer } from './punch-button';
import { CalendarCheck } from 'lucide-react';

// The Punch In control inside the welcome guide, so a new person can do the
// first step without leaving the guide. It reads the same shared state as the
// header, so the two can never disagree.
export default function GuideAttendanceAction() {
  const { user } = useAuth();
  const { loading, today, status, canPunchIn } = usePunch();

  // Admins do not punch.
  if (!user || user.role === 'ADMIN') return null;
  if (loading || !today) return null;

  // Still working: the clock and the way out.
  if (status === 'OPEN') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <PunchTimer />
        <PunchOutButton />
      </div>
    );
  }

  // Finished for today.
  if (status === 'COMPLETE') {
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CalendarCheck className="w-4 h-4 flex-shrink-0" />
        You have punched out for today. Your time is on the My Attendance page.
      </p>
    );
  }

  if (status === 'MISSED_PUNCH') {
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <CalendarCheck className="w-4 h-4 flex-shrink-0" />
        This day was not punched out, so no time was recorded for it.
      </p>
    );
  }

  // No session yet: say why there is no button, or offer Punch In.
  if (!canPunchIn) {
    const why = today.is_off_day
      ? 'Today is an off day, so there is nothing to punch.'
      : today.status === 'LEAVE' || today.status === 'HALF_DAY'
      ? 'You are on leave today, so there is no punch.'
      : 'Punch in is closed for today. Only an admin can change it.';
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <CalendarCheck className="w-4 h-4 flex-shrink-0" />
        {why}
      </p>
    );
  }

  return <PunchInButton label="Punch In now" />;
}
