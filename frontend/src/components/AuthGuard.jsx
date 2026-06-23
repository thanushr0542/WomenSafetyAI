import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import supabase from '../supabaseClient';

export default function AuthGuard({ children, allowedRoles = [] }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const location = useLocation();

  useEffect(() => {
    let active = true;

    const checkAuth = async () => {
      try {
        const { data: { session: activeSession } } = await supabase.auth.getSession();
        if (!activeSession) {
          if (active) {
            setSession(null);
            setLoading(false);
          }
          return;
        }

        if (active) {
          setSession(activeSession);
        }

        // Fetch user profile to check role
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', activeSession.user.id)
          .single();

        if (active) {
          if (profile) {
            setUserRole(profile.role);
          } else {
            console.error('Profile not found:', error);
            // Default to user role if profile missing
            setUserRole('user');
          }
          setLoading(false);
        }
      } catch (err) {
        console.error('Auth check error:', err);
        if (active) {
          setLoading(false);
        }
      }
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'SIGNED_OUT') {
        if (active) {
          setSession(null);
          setUserRole(null);
          setLoading(false);
        }
      } else if (newSession) {
        if (active) {
          setSession(newSession);
        }
        // Fetch role again on login
        supabase
          .from('profiles')
          .select('role')
          .eq('id', newSession.user.id)
          .single()
          .then(({ data }) => {
            if (active && data) {
              setUserRole(data.role);
              setLoading(false);
            }
          });
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-4 text-text-primary">
        <div className="w-16 h-16 border-4 border-t-accent-primary border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
        <p className="font-semibold text-text-secondary">Securing session...</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    // Role mismatch, redirect to respective homepage
    if (userRole === 'admin') return <Navigate to="/admin" replace />;
    if (userRole === 'police') return <Navigate to="/police" replace />;
    if (userRole === 'trusted_contact') return <Navigate to="/tc-dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
