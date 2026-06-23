import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, LogOut, User, Menu, X } from 'lucide-react';
import supabase from '../supabaseClient';

export default function Navbar({ onToggleSidebar }) {
  const [profile, setProfile] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', session.user.id)
          .single();
        if (active && data) {
          setProfile(data);
        }
      }
    };

    fetchProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        if (active) setProfile(null);
      } else {
        fetchProfile();
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'admin':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-600 text-white">Admin</span>;
      case 'police':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-500 text-white">Police</span>;
      case 'trusted_contact':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-500 text-white">Trusted Contact</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-600 text-white">User</span>;
    }
  };

  return (
    <nav className="h-16 bg-bg-primary border-b border-border-purple flex items-center justify-between px-6 sticky top-0 z-50">
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button 
            onClick={onToggleSidebar}
            className="p-1 hover:bg-bg-secondary rounded text-text-secondary hover:text-text-primary lg:hidden"
          >
            <Menu className="w-6 h-6" />
          </button>
        )}
        <Link to="/" className="flex items-center gap-2 text-text-primary hover:opacity-90">
          <Shield className="w-7 h-7 text-accent-primary fill-accent-primary/20" />
          <span className="font-sans font-bold text-lg tracking-wide hidden sm:inline">Women Safety AI</span>
        </Link>
      </div>

      {profile && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 bg-bg-secondary border border-border-purple rounded-xl px-3.5 py-1.5">
            <div className="w-8 h-8 rounded-lg bg-accent-primary/10 flex items-center justify-center border border-accent-primary/20">
              <User className="w-4 h-4 text-accent-bright" />
            </div>
            <div className="flex flex-col items-start leading-none gap-1">
              <span className="text-sm font-semibold text-text-primary max-w-[120px] truncate">
                {profile.full_name}
              </span>
              {getRoleBadge(profile.role)}
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 hover:bg-sos/10 hover:text-sos text-text-secondary border border-transparent hover:border-sos/20 rounded-xl transition-all"
            title="Log Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      )}
    </nav>
  );
}
