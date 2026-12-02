import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi, onboardingApi } from '../lib/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);
  // The welcome guide for whoever is signed in, and whether it is open.
  // `guide` holds the signed-in person's own guide only (it is keyed to their
  // id below), so one person's guide can never be shown to another on a
  // shared computer.
  const [guide, setGuide] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      authApi
        .getMe()
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('user', JSON.stringify(res.data));
        })
        .catch(() => {
          setUser(null);
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Load the guide for the signed-in person. If they have never finished it,
  // open it: this is the first-time journey. The request is tagged with the id
  // it was made for, and ignored if that is no longer who is signed in.
  const userId = user?.id || null;
  useEffect(() => {
    if (loading || !userId) return undefined;
    let cancelled = false;
    onboardingApi
      .getGuide()
      .then((res) => {
        if (cancelled) return;
        setGuide({ ...res.data, forUserId: userId });
        if (!res.data?.completed_at) setGuideOpen(true);
      })
      .catch(() => {
        // Silent on purpose: a guide that fails to load must never block the app.
      });
    return () => {
      cancelled = true;
    };
  }, [loading, userId]);

  // Only the current person's guide. After a sign-out or a switch of account
  // on the same browser, a stale guide from state is not theirs to see.
  const myGuide = guide && guide.forUserId === userId ? guide : null;

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    const { user: userData, token } = res.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    authApi.logout().catch(() => {});
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setGuide(null);
    setGuideOpen(false);
  };

  // Close the guide and record that this person finished it, so it does not
  // open by itself again. It stays available from "How it works".
  const finishGuide = () => {
    setGuideOpen(false);
    if (myGuide) setGuide({ ...myGuide, completed_at: new Date().toISOString() });
    onboardingApi.complete().catch(() => {
      // If this fails the guide opens again next sign-in, which is harmless.
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, loading, guide: myGuide, guideOpen, setGuideOpen, finishGuide }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
