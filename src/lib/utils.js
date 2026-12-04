import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(mins) {
  if (!mins && mins !== 0) return "0m";
  const hours = Math.floor(mins / 60);
  const remainingMinutes = mins % 60;
  if (hours > 0 && remainingMinutes > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${remainingMinutes}m`;
}

// Seconds as "8h 52m" (or "45m", or "0m"). Used everywhere a punch duration,
// or any length of time, is shown. `null` means no time was recorded, and is
// shown as an em dash rather than a misleading "0m".
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "—";
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

// Seconds as a running clock, "HH:MM:SS". For the live timer only.
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

// A time of day as "09:02". `value` is an ISO date from the server.
export function formatTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── The punch timer's arithmetic ──────────────────────────────────────────────
// Pure functions, so the one part of the timer that can be wrong can be tested.
//
// The server is the only trusted clock. The browser's clock can be minutes or
// years out. So the page measures the difference between the two, and after
// that always works in the server's time.

// How far the browser's clock is from the server's, in seconds
// (serverNow = browserNow + offset). A request takes time, and the server's
// time was true halfway through it, so the browser's clock is compared with the
// middle of the request rather than with either end.
export function clockOffset(serverNowSec, sentAtSec, receivedAtSec) {
  return serverNowSec - (sentAtSec + receivedAtSec) / 2;
}

// Seconds since the punch-in, at a moment on the server's clock.
// Never negative, even if the clocks disagree by a little.
export function elapsedSeconds(punchedInAtSec, serverNowSec) {
  if (punchedInAtSec === null || punchedInAtSec === undefined) return null;
  return Math.max(0, serverNowSec - punchedInAtSec);
}

// ── Months, for the attendance history pages ─────────────────────────────────
// Months are named YYYY-MM, and every calculation is done on plain numbers so
// no time zone and no browser clock can move a date by a day.

// The month of a YYYY-MM-DD date: "2026-12-04" -> "2026-12".
export function monthOf(date) {
  return date ? String(date).slice(0, 7) : null;
}

// The month that is `back` months before YYYY-MM. Handles year boundaries:
// one month before 2026-01 is 2025-12.
export function monthsBefore(month, back) {
  if (!month) return null;
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 - back, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// How many months `month` is before `reference` (0 when they are the same,
// negative when `month` is later). Used to turn a chosen month into a step.
export function monthsApart(reference, month) {
  if (!reference || !month) return 0;
  const [ry, rm] = reference.split("-").map(Number);
  const [my, mm] = month.split("-").map(Number);
  return (ry - my) * 12 + (rm - mm);
}

// "December 2026", for the month heading.
export function monthLabel(month) {
  if (!month) return "";
  return new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

// A weekday like "Thu" for a YYYY-MM-DD date. The hour of noon is used so no
// time zone can push the date to the day before or after.
export function weekdayShort(dateStr) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });
}

// A date like "4 Dec 2026".
export function longDate(dateStr) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// Returns today's date as YYYY-MM-DD in the browser's local timezone.
// Never use new Date().toISOString().split('T')[0] — that gives UTC date,
// which is one day behind for timezones east of UTC (IST, GST, etc.).
export function localDateStr(date) {
  const d = date || new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// Offset today by N days (negative = past, positive = future), returns YYYY-MM-DD local.
export function localDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}

// How a task came to this person. Used everywhere so the wording is identical.
//   recurring  -> from a repeating template (created by a job, not a person)
//   reassigned -> created because an earlier task was missed
//   assigned   -> someone gave it to them directly
export function taskSource(task, frequency) {
  if (!task) return { key: 'assigned', label: 'Assigned', detail: '' };
  if (task.reassigned_from) {
    return { key: 'reassigned', label: 'Reassigned', detail: 'Moved here after being missed.' };
  }
  if (task.task_type === 'RECURRING' || task.auto_generated) {
    const label = frequency
      ? String(frequency).charAt(0) + String(frequency).slice(1).toLowerCase()
      : 'Recurring';
    return {
      key: 'recurring',
      label,
      detail: 'Part of a repeating template. Time changes apply to this day only.',
    };
  }
  return { key: 'assigned', label: 'Assigned', detail: '' };
}

