import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { supabase } from '../utils/supabaseClient';
import { AuthContext } from './authStateContext';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [supabaseStorageReady, setSupabaseStorageReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async ({ email, password }) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);

    // Supabase Storage can only enforce authenticated writes if this same
    // account also exists in Supabase Auth.
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSupabaseStorageReady(!error);

    return credential.user;
  };

  const logout = async () => {
    await Promise.allSettled([
      signOut(auth),
      supabase.auth.signOut()
    ]);
    setSupabaseStorageReady(false);
  };

  const value = useMemo(() => ({
    authLoading,
    isAdmin: Boolean(user),
    login,
    logout,
    supabaseStorageReady,
    user
  }), [authLoading, supabaseStorageReady, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
