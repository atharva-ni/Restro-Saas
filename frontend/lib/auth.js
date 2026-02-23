'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from './supabase';
import api from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [restaurant, setRestaurant] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabaseClient();

    // Get initial session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session) {
        await loadRestaurant();
      }
      setLoading(false);
    });

    // Listen for auth changes (token refresh, logout, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        await loadRestaurant();
      }
      if (event === 'SIGNED_OUT') {
        setRestaurant(null);
        router.push('/login');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadRestaurant() {
    try {
      const { data } = await api.get('/auth/me');
      setRestaurant(data.restaurant);
    } catch {
      setRestaurant(null);
    }
  }

  async function login(email, password) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await loadRestaurant();
    router.push('/dashboard');
  }

  async function logout() {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setRestaurant(null);
    router.push('/login');
  }

  return (
    <AuthContext.Provider value={{ restaurant, session, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
