import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  AlertOctagon, 
  Map, 
  MessageSquare, 
  Users, 
  FileText, 
  UserCog, 
  MapPin, 
  ShieldAlert, 
  Settings,
  X
} from 'lucide-react';
import supabase from '../supabaseClient';

export default function Sidebar({ isOpen, onClose }) {
  const [role, setRole] = useState('user');

  useEffect(() => {
    let active = true;
    const fetchRole = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single();
        if (active && data) {
          setRole(data.role);
        }
      }
    };
    fetchRole();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        if (active) setRole('user');
      } else {
        fetchRole();
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const getLinks = () => {
    switch (role) {
      case 'admin':
        return [
          { to: '/admin', label: 'Stats Overview', icon: LayoutDashboard },
          { to: '/admin/zones', label: 'Unsafe Zones', icon: MapPin },
          { to: '/admin/users', label: 'User Roles', icon: Users }
        ];
      case 'police':
        return [
          { to: '/police', label: 'Police Hub', icon: ShieldAlert }
        ];
      case 'trusted_contact':
        return [
          { to: '/tc-dashboard', label: 'SOS Tracker', icon: AlertOctagon }
        ];
      default:
        return [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/sos', label: 'SOS Alert', icon: AlertOctagon },
          { to: '/map', label: 'Safety Map', icon: Map },
          { to: '/chat', label: 'AI Helper', icon: MessageSquare },
          { to: '/contacts', label: 'Trusted Contacts', icon: Users },
          { to: '/reports', label: 'Incident Reports', icon: FileText },
          { to: '/profile', label: 'My Profile', icon: UserCog }
        ];
    }
  };

  const navLinks = getLinks();

  const activeStyle = "flex items-center gap-3 px-4 py-3 bg-accent-primary/20 text-accent-bright border-l-4 border-accent-primary font-semibold transition-all";
  const inactiveStyle = "flex items-center gap-3 px-4 py-3 text-text-secondary hover:text-text-primary hover:bg-bg-card/40 border-l-4 border-transparent transition-all";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-bg-secondary border-r border-border-purple w-[240px]">
      <div className="h-16 flex items-center justify-between px-6 lg:hidden border-b border-border-purple">
        <span className="font-bold text-text-primary">Safety Menu</span>
        <button onClick={onClose} className="p-1 hover:bg-bg-card rounded text-text-secondary">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 py-6 flex flex-col gap-1 overflow-y-auto">
        {navLinks.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onClose}
              className={({ isActive }) => isActive ? activeStyle : inactiveStyle}
            >
              <Icon className="w-5 h-5" />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </div>

      <div className="p-4 border-t border-border-purple text-xs text-text-secondary text-center">
        Women Safety AI &copy; 2026
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 h-[calc(100vh-64px)] sticky top-16">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Mobile Drawer Content */}
      <aside className={`fixed top-0 bottom-0 left-0 z-50 lg:hidden transform transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {sidebarContent}
      </aside>
    </>
  );
}
