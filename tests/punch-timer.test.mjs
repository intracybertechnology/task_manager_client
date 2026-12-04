// Unit tests for the punch timer's arithmetic and the time formatting in
// client/src/lib/utils.js. They import the real module, exactly as the app
// does, so they test the code that ships and not a copy of its text.
//
// No browser and no database needed.
// Run from the client folder:  node tests/punch-timer.test.mjs

import assert from 'node:assert/strict';
import { formatDuration, formatClock, formatTime, clockOffset, elapsedSeconds } from '../src/lib/utils.js';
import { monthOf, monthsBefore, monthsApart } from '../src/lib/utils.js';

let passed = 0;
let failed = 0;
const test = (label, fn) => {
  try {
    fn();
    passed++;
    console.log(`  ok  ${label}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL ${label}\n       ${err.message}`);
  }
};

const SEVEN = 9 * 3600; // 09:00:00, as seconds into the day
const YEAR = 365 * 24 * 3600;

// Clock arithmetic is done in floating-point seconds, so results can be a
// fraction of a million-millionth out. That is far below the one second the
// timer displays, so comparisons allow for it.
const nearly = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-6, `${why}: ${a} vs ${b}`);
// The number the timer would show for a duration in seconds.
const shown = (sec) => Math.floor(Math.max(0, sec));

// ── the clock offset ──────────────────────────────────────────────────────────
test('when the browser clock is right and the request is instant, the offset is zero', () => {
  assert.equal(clockOffset(1000, 1000, 1000), 0);
});

test('a request that takes time is measured at its middle, not its end', () => {
  // Sent at 1000, the server said 1003, the reply arrived at 1004. The server's
  // time was true at 1002, the middle, so the browser is 1 second behind.
  assert.equal(clockOffset(1003, 1000, 1004), 1);
});

test('a slow request is allowed for, so a slow network does not shift the timer', () => {
  // A 10 second request. The server's time was true halfway through it.
  assert.equal(clockOffset(500, 495, 505), 0);
});

test('a browser clock that is 10 minutes fast gives an offset that corrects it', () => {
  // The browser says 700, the server says 100: the browser is 600s ahead.
  const offset = clockOffset(100, 700, 700);
  assert.equal(offset, -600);
  // Applying the offset brings the browser back to the server's time.
  assert.equal(700 + offset, 100);
});

test('a browser clock that is 10 minutes slow is corrected the other way', () => {
  const offset = clockOffset(700, 100, 100);
  assert.equal(offset, 600);
  assert.equal(100 + offset, 700);
});

test('a browser clock set to the wrong year still gives a usable offset', () => {
  for (const skew of [YEAR, -YEAR, 10 * YEAR, -10 * YEAR]) {
    const browser = 1_700_000_000 + skew;
    const offset = clockOffset(1_700_000_000, browser, browser);
    assert.equal(browser + offset, 1_700_000_000, `a clock ${skew / YEAR} year(s) out`);
  }
});

// ── elapsed time ──────────────────────────────────────────────────────────────
test('elapsed time is the server time now minus the punch-in time', () => {
  assert.equal(elapsedSeconds(1000, 1000), 0);
  assert.equal(elapsedSeconds(1000, 1030), 30);
  assert.equal(elapsedSeconds(1000, 1000 + 32880), 32880); // 9h 08m
});

test('elapsed time is never negative, even if the clocks disagree slightly', () => {
  assert.equal(elapsedSeconds(1000, 990), 0);
});

test('no punch-in means no elapsed time (null, not zero)', () => {
  assert.equal(elapsedSeconds(null, 1000), null);
  assert.equal(elapsedSeconds(undefined, 1000), null);
});

test('the timer is right whatever the browser clock says', () => {
  // The person punched in at 09:00:00 server time. It is now 09:00:37.
  const punchedIn = SEVEN;
  const serverNow = SEVEN + 37;
  for (const browserSkew of [0, 5, 600, -600, YEAR, -YEAR, 10 * YEAR, -10 * YEAR]) {
    const browserNow = serverNow + browserSkew;
    const offset = clockOffset(serverNow, browserNow, browserNow);
    const shown = elapsedSeconds(punchedIn, browserNow + offset);
    assert.equal(shown, 37, `a browser ${browserSkew}s out should still show 37`);
  }
});

test('a slow network does not change the timer', () => {
  // The page reads the server's clock halfway through a request, so however
  // long the request took, the offset puts the browser on server time.
  const punchedIn = SEVEN;
  for (const requestSeconds of [0, 0.2, 2, 10, 30]) {
    // The server read its clock at 09:00:37, in the middle of the request.
    const serverNow = SEVEN + 37;
    const sent = serverNow - requestSeconds / 2;
    const received = serverNow + requestSeconds / 2;
    const offset = clockOffset(serverNow, sent, received);
    // At the moment the reply arrived, the true time was 37 + half the request.
    const trueElapsed = 37 + requestSeconds / 2;
    nearly(elapsedSeconds(punchedIn, received + offset), trueElapsed, `a ${requestSeconds}s request`);
    // And what the timer would show is the whole number of seconds.
    assert.equal(shown(elapsedSeconds(punchedIn, received + offset)), Math.floor(trueElapsed));
  }
});

test('the offset works with fractional seconds, as a real clock gives', () => {
  // Server says 37.25 at the middle of a 0.7s request (sent 36.9, received 37.6).
  const serverNow = SEVEN + 37.25;
  const sent = SEVEN + 36.9;
  const received = SEVEN + 37.6;
  const offset = clockOffset(serverNow, sent, received);
  // The browser's clock agreed with the server here, so the offset is zero.
  nearly(offset, 0, 'offset');
  // When the reply arrived, 0.35s after the server read its clock.
  nearly(elapsedSeconds(SEVEN, received + offset), 37.6, 'elapsed when the reply arrived');
});

test('the offset is right when the network is slow AND the browser clock is wrong', () => {
  // Both problems at once: a 4 second request and a browser 600s fast.
  const serverNow = SEVEN + 100;
  const skew = 600;
  const sent = serverNow - 2 + skew;
  const received = serverNow + 2 + skew;
  const offset = clockOffset(serverNow, sent, received);
  nearly(offset, -skew, 'offset');
  nearly(elapsedSeconds(SEVEN, received + offset), 102, 'elapsed when the reply arrived');
});

// ── how times are shown ───────────────────────────────────────────────────────
test('a duration is shown as hours and minutes', () => {
  assert.equal(formatDuration(32880), '9h 8m');
  assert.equal(formatDuration(32400), '9h');
  assert.equal(formatDuration(31800), '8h 50m');
  assert.equal(formatDuration(540), '9m');
  assert.equal(formatDuration(2700), '45m');
  assert.equal(formatDuration(0), '0m');
});

test('no duration is shown as a dash, never as "0m"', () => {
  // A miss-punch has no time. Showing "0m" would read as a zero-hour day.
  assert.equal(formatDuration(null), '—');
  assert.equal(formatDuration(undefined), '—');
});

test('a duration is rounded down to the minute', () => {
  assert.equal(formatDuration(59), '0m');
  assert.equal(formatDuration(60), '1m');
  assert.equal(formatDuration(3599), '59m');
  assert.equal(formatDuration(3600), '1h');
  assert.equal(formatDuration(3601), '1h');
});

test('a negative or nonsensical duration shows as "0m" rather than breaking', () => {
  assert.equal(formatDuration(-100), '0m');
  assert.equal(formatDuration(NaN), '0m');
});

test('the clock is always HH:MM:SS', () => {
  assert.equal(formatClock(0), '00:00:00');
  assert.equal(formatClock(37), '00:00:37');
  assert.equal(formatClock(60), '00:01:00');
  assert.equal(formatClock(3600), '01:00:00');
  assert.equal(formatClock(32880), '09:08:00');
  assert.equal(formatClock(36000), '10:00:00');
});

test('over 24 hours the clock keeps counting hours instead of wrapping to zero', () => {
  assert.equal(formatClock(86400), '24:00:00');
  assert.equal(formatClock(90061), '25:01:01');
  assert.notEqual(formatClock(86400), '00:00:00');
});

test('the clock never shows a negative time', () => {
  assert.equal(formatClock(-5), '00:00:00');
  assert.equal(formatClock(NaN), '00:00:00');
});

test('the clock drops fractions of a second, so it does not flicker', () => {
  assert.equal(formatClock(36.99), '00:00:36');
  assert.equal(formatClock(37.0), '00:00:37');
});

// ── a time of day ─────────────────────────────────────────────────────────────
test('no time is shown as a dash', () => {
  assert.equal(formatTime(null), '—');
  assert.equal(formatTime(''), '—');
});

test('a time is shown as the browser shows any time of day: hours and minutes, no seconds', () => {
  // The format follows the reader's locale, as every other time in the app
  // does: "09:27" on a 24-hour locale, "09:27 AM" on a 12-hour one. So this
  // checks the shape (hours and minutes only) rather than the exact text.
  const iso = '2026-12-04T03:27:47.995Z';
  const shownText = formatTime(iso);
  const expected = new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  assert.equal(shownText, expected);
  const d = new Date(iso);
  assert.ok(shownText.includes(String(d.getHours()).padStart(2, '0')) || shownText.includes(String((d.getHours() + 11) % 12 + 1).padStart(2, '0')), shownText);
  assert.ok(shownText.includes(String(d.getMinutes()).padStart(2, '0')), shownText);
  // No seconds: a time with seconds would be "HH:MM:SS" or "HH:MM:SS AM".
  assert.equal(shownText.split(':').length, 2, shownText);
});

// ── months, for the history pages ─────────────────────────────────────────────
// Months are YYYY-MM. Every calculation is on plain numbers, so no time zone
// and no browser clock can move a date across a boundary.
test('the month of a date', () => {
  assert.equal(monthOf('2026-12-04'), '2026-12');
  assert.equal(monthOf('2026-01-01'), '2026-01');
  assert.equal(monthOf(null), null);
  assert.equal(monthOf(undefined), null);
  assert.equal(monthOf(''), null);
});

test('months back, including across a year boundary', () => {
  assert.equal(monthsBefore('2026-12', 0), '2026-12');
  assert.equal(monthsBefore('2026-12', 1), '2026-11');
  assert.equal(monthsBefore('2026-01', 1), '2025-12'); // the year boundary
  assert.equal(monthsBefore('2026-12', 12), '2025-12');
  assert.equal(monthsBefore('2026-12', 13), '2025-11');
  assert.equal(monthsBefore('2026-12', 24), '2024-12');
  assert.equal(monthsBefore(null, 3), null);
});

test('a negative step goes forward, which is how the stepper uses it', () => {
  assert.equal(monthsBefore('2026-11', -1), '2026-12');
  assert.equal(monthsBefore('2025-12', -1), '2026-01'); // the year boundary
});

test('every result is a real YYYY-MM, for 60 months in each direction', () => {
  for (let step = -60; step <= 60; step += 1) {
    const m = monthsBefore('2026-06', step);
    assert.match(m, /^\d{4}-(0[1-9]|1[0-2])$/, `step ${step} gave ${m}`);
  }
});

test('months apart turns a chosen month into a step', () => {
  assert.equal(monthsApart('2026-12', '2026-12'), 0);
  assert.equal(monthsApart('2026-12', '2026-11'), 1);
  assert.equal(monthsApart('2026-12', '2025-12'), 12);
  assert.equal(monthsApart('2026-12', '2027-01'), -1); // a later month
  assert.equal(monthsApart(null, '2026-12'), 0);
  assert.equal(monthsApart('2026-12', null), 0);
});

test('going back and then forward returns to the starting month', () => {
  for (const start of ['2026-12', '2026-01', '2024-02', '2000-01']) {
    for (const back of [1, 2, 6, 12, 25]) {
      const away = monthsBefore(start, back);
      assert.equal(monthsApart(start, away), back, `${start}, ${back} back`);
      assert.equal(monthsBefore(away, -back), start, `${start}, ${back} back and forward`);
    }
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
