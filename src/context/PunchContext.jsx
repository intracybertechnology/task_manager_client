import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { attendanceApi } from '../lib/api';
import { clockOffset, elapsedSeconds } from '../lib/utils';

// The signed-in person's punch state for today, shared by every place that shows
// it: the header, the once-a-day popup and the Today tab. One source, so a
// Punch Out in one place updates the others at once.
//
// THE BROWSER DOES NOT COUNT TIME. The server is the only clock that matters:
// it records the punches and it tells the page what time it is. The page works
// out how far its own clock is from the server's, once per load, and uses that
// difference for the ticking display. A computer whose clock is wrong still
// shows the right elapsed time. The arithmetic is in lib/utils (clockOffset,
// elapsedSeconds) where it is unit tested.
//
// The number shown while a session is open is a DISPLAY. The recorded duration
// is calculated by the server at Punch Out and is never sent by the browser.

const PunchContext = createContext(null);

const nowSeconds = () => Date.now() / 1000;

// One request for today's state, which also measures the clock difference.
const fetchToday = async () => {
  const sentAt = nowSeconds();
  const res = await attendanceApi.getMyToday();
  const receivedAt = nowSeconds();
  const serverAt = new Date(res.data.server_time).getTime() / 1000;
  return { data: res.data, offset: clockOffset(serverAt, sentAt, receivedAt) };
};

// The whole state for one account, in a single object, so that a change of
// account replaces all of it at once and nothing from the previous person can
// linger in it. `owner` is the account the state belongs to.
const emptyFor = (owner) => ({ owner, today: null, offset: 0, loading: true });

export function PunchProvider({ children, user }) {
  const canPunch = user?.role === 'EMPLOYEE' || user?.role === 'MANAGER';
  const userId = user?.id || null;

  const [state, setState] = useState(() => emptyFor(null));
  // The moment of the last tick, on the browser's clock. The display is worked
  // out from it, so it is always current however long the tick took to arrive.
  const [tick, setTick] = useState(nowSeconds);

  // Load once for whoever is signed in.
  useEffect(() => {
    if (!canPunch || !userId) return undefined;
    let cancelled = false;
    setState(emptyFor(userId));
    fetchToday()
      .then(({ data, offset }) => {
        if (!cancelled) setState({ owner: userId, today: data, offset, loading: false });
      })
      .catch(() => {
        // Silent on purpose: the header must never break the app if this fails.
        if (!cancelled) setState({ owner: userId, today: null, offset: 0, loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [canPunch, userId]);

  // Tick once a second, only while a session is open: the only time a ticking
  // display is needed. The interval is started by the effect; the time itself
  // is read when each tick fires, never inside the effect.
  const own = canPunch && state.owner === userId;
  const session = own ? state.today?.session || null : null;
  const isOpen = session?.status === 'OPEN';
  useEffect(() => {
    if (!isOpen) return undefined;
    const id = setInterval(() => setTick(nowSeconds()), 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  // Punch in or out, then take the new state from the server, which is the
  // record. What the page had worked out for itself is discarded.
  // Stable between renders, so the actions below never close over a stale one.
  const refresh = useCallback(async () => {
    const { data, offset } = await fetchToday();
    setState({ owner: userId, today: data, offset, loading: false });
    setTick(nowSeconds());
    return data;
  }, [userId]);

  const value = useMemo(() => {
    const punchedInAt = session ? new Date(session.punched_in_at).getTime() / 1000 : null;
    const serverNow = tick + (own ? state.offset : 0);
    return {
      canPunch,
      loading: own ? state.loading : false,
      today: own ? state.today : null,
      session,
      status: session ? session.status : null,
      // True only when the server says a punch-in is possible now.
      canPunchIn: Boolean(own && state.today?.can_mark) && !session,
      isOpen,
      // Seconds since punch-in, for the ticking display. null when not open.
      elapsedSeconds: isOpen ? elapsedSeconds(punchedInAt, serverNow) : null,
      punchIn: async () => {
        await attendanceApi.punchIn();
        return refresh();
      },
      punchOut: async () => {
        await attendanceApi.punchOut();
        return refresh();
      },
      refresh,
    };
  }, [canPunch, own, state, session, isOpen, tick, refresh]);

  return <PunchContext.Provider value={value}>{children}</PunchContext.Provider>;
}

export function usePunch() {
  return useContext(PunchContext);
}
