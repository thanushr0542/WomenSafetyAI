import React, { useEffect, useState } from 'react';
import { LayoutDashboard, Users, AlertTriangle, FileText, CheckCircle, Navigation, MapPin } from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    users: 0,
    sosToday: 0,
    reports: 0,
    zones: 0
  });
  const [sosEvents, setSosEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchAdminData = async () => {
      // 1. Fetch Stats
      const { data: users } = await supabase.from('profiles').select('id');
      const { data: reports } = await supabase.from('incident_reports').select('id');
      const { data: zones } = await supabase.from('unsafe_zones').select('id');
      
      const { data: sos } = await supabase
        .from('sos_events')
        .select('*, profiles(full_name, phone)');

      if (active) {
        const today = new Date().toDateString();
        const sosTodayCount = (sos || []).filter(e => new Date(e.triggered_at).toDateString() === today).length;
        
        setStats({
          users: users?.length || 0,
          sosToday: sosTodayCount,
          reports: reports?.length || 0,
          zones: zones?.length || 0
        });

        // Sort SOS events: active first, then most recent
        const sortedSos = (sos || []).sort((a, b) => {
          if (a.status === 'active' && b.status === 'resolved') return -1;
          if (a.status === 'resolved' && b.status === 'active') return 1;
          return new Date(b.triggered_at) - new Date(a.triggered_at);
        });

        setSosEvents(sortedSos);
        setLoading(false);
      }
    };

    fetchAdminData();

    // Subscribe to realtime updates for active SOS events
    const channel = supabase.channel('admin-sos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_events' }, () => {
        fetchAdminData();
      })
      .subscribe();

    return () => {
      active = false;
      channel.unsubscribe();
    };
  }, []);

  const handleResolveSos = async (eventId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/sos/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: eventId })
      });
      const data = await response.json();
      if (data.success) {
        // Fallback or update local state
        setSosEvents(sosEvents.map(e => e.id === eventId ? { ...e, status: 'resolved', resolved_at: new Date().toISOString() } : e));
      }
    } catch (err) {
      console.warn('API resolve fail, running client update:', err);
      await supabase
        .from('sos_events')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', eventId);
      
      setSosEvents(sosEvents.map(e => e.id === eventId ? { ...e, status: 'resolved', resolved_at: new Date().toISOString() } : e));
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      
      {/* Header */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Admin Control Center</h1>
          <p className="text-xs text-text-secondary mt-1">Platform telemetry and safety trigger response actions</p>
        </div>
        <LayoutDashboard className="w-8 h-8 text-accent-primary" />
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1 */}
        <div className="safety-card p-4 sm:p-5 flex items-center gap-4 bg-bg-card border border-border-purple rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-text-secondary font-semibold uppercase">Total Users</p>
            <p className="text-xl sm:text-2xl font-extrabold text-text-primary mt-0.5">{stats.users}</p>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="safety-card p-4 sm:p-5 flex items-center gap-4 bg-bg-card border border-border-purple rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-sos/10 border border-sos/20 flex items-center justify-center text-sos shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-text-secondary font-semibold uppercase">SOS Alerts Today</p>
            <p className="text-xl sm:text-2xl font-extrabold text-text-primary mt-0.5">{stats.sosToday}</p>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="safety-card p-4 sm:p-5 flex items-center gap-4 bg-bg-card border border-border-purple rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-bright shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-text-secondary font-semibold uppercase">Incidents Filed</p>
            <p className="text-xl sm:text-2xl font-extrabold text-text-primary mt-0.5">{stats.reports}</p>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="safety-card p-4 sm:p-5 flex items-center gap-4 bg-bg-card border border-border-purple rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-warning/10 border border-warning/20 flex items-center justify-center text-warning shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-text-secondary font-semibold uppercase">Unsafe Zones</p>
            <p className="text-xl sm:text-2xl font-extrabold text-text-primary mt-0.5">{stats.zones}</p>
          </div>
        </div>

      </div>

      {/* SOS Events table */}
      <div className="safety-card flex flex-col gap-4">
        <h2 className="font-bold text-text-primary text-base">Recent Emergency SOS Broadcasts</h2>

        {loading ? (
          <p className="text-xs text-text-secondary">Loading telemetry log...</p>
        ) : sosEvents.length === 0 ? (
          <div className="text-center py-12 text-text-secondary text-sm">
            No emergency alerts have been triggered yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-border-purple rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-bg-secondary border-b border-border-purple text-text-secondary font-semibold uppercase tracking-wider">
                  <th className="p-4">User</th>
                  <th className="p-4">Time Triggered</th>
                  <th className="p-4">GPS Location</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-purple/50">
                {sosEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-bg-secondary/40 transition-all">
                    <td className="p-4 font-bold text-text-primary">
                      {event.profiles ? event.profiles.full_name : 'Jane Doe'}
                    </td>
                    <td className="p-4 text-text-secondary font-mono">
                      {new Date(event.triggered_at).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <a
                        href={`https://maps.google.com/?q=${event.latitude},${event.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-accent-bright hover:underline flex items-center gap-1 font-mono font-bold"
                      >
                        <Navigation className="w-3.5 h-3.5 rotate-45 text-accent-primary" />
                        {event.latitude.toFixed(4)}, {event.longitude.toFixed(4)}
                      </a>
                    </td>
                    <td className="p-4 capitalize text-text-secondary font-medium">
                      {event.trigger_method.replace('_', ' ')}
                    </td>
                    <td className="p-4">
                      {event.status === 'active' ? (
                        <span className="bg-sos/15 text-sos border border-sos/35 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                          Active SOS
                        </span>
                      ) : (
                        <span className="bg-safe/10 text-safe border border-safe/30 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Resolved
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {event.status === 'active' && (
                        <button
                          onClick={() => handleResolveSos(event.id)}
                          className="px-3.5 py-1.5 bg-safe text-bg-primary rounded-lg font-bold text-[11px] hover:opacity-90 active:scale-95 transition-all flex items-center gap-1 inline-flex"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Resolve Alert
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
