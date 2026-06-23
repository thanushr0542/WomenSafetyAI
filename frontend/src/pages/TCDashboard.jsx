import React, { useEffect, useState } from 'react';
import { ShieldAlert, Compass, Navigation, Phone, CheckCircle, Clock } from 'lucide-react';
import supabase from '../supabaseClient';

export default function TCDashboard() {
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchActiveAlerts = async () => {
    // Fetch active SOS events
    const { data, error } = await supabase
      .from('sos_events')
      .select('*, profiles(full_name, phone)')
      .eq('status', 'active');

    if (error) {
      console.error(error);
      return;
    }

    const formatted = (data || []).map(e => ({
      id: e.id,
      latitude: e.latitude,
      longitude: e.longitude,
      triggered_at: e.triggered_at,
      trigger_method: e.trigger_method,
      user_name: e.profiles ? e.profiles.full_name : 'Jane Doe',
      user_phone: e.profiles ? e.profiles.phone : ''
    }));

    setActiveAlerts(formatted);

    // Default select the first active alert
    if (formatted.length > 0 && !selectedAlert) {
      setSelectedAlert(formatted[0]);
    } else if (formatted.length === 0) {
      setSelectedAlert(null);
    } else if (selectedAlert) {
      // Refresh current selected alert coordinates
      const current = formatted.find(a => a.id === selectedAlert.id);
      if (current) setSelectedAlert(current);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchActiveAlerts();

    // Subscribe to realtime database changes for live tracking coordinates
    const channel = supabase.channel('tc-sos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_events' }, () => {
        fetchActiveAlerts();
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [selectedAlert]);

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Trusted Contact Tracker</h1>
          <p className="text-xs text-text-secondary mt-1">
            Realtime location tracking feed for users who shared their safety status
          </p>
        </div>
        <ShieldAlert className="w-8 h-8 text-safe" />
      </div>

      {loading ? (
        <p className="text-xs text-text-secondary">Resolving active streams...</p>
      ) : activeAlerts.length === 0 ? (
        // Safe state
        <div className="safety-card py-16 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-14 h-14 rounded-full bg-safe/10 border border-safe/25 flex items-center justify-center text-safe">
            <CheckCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-text-primary">No Active Emergency Broadcasts</h2>
          <p className="text-xs text-text-secondary max-w-sm leading-relaxed mt-1">
            All users in your circle of trust are currently marked as safe. You will receive an SMS alert if an SOS panic button is triggered.
          </p>
        </div>
      ) : (
        // Active Tracking State
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          
          {/* Tracking Details sidebar panel */}
          <div className="safety-card md:col-span-4 flex flex-col gap-4">
            <h2 className="font-bold text-text-primary text-base">Select Alert Target</h2>
            
            {/* List */}
            <div className="flex flex-col gap-3 flex-1 overflow-y-auto">
              {activeAlerts.map(alert => (
                <button
                  key={alert.id}
                  onClick={() => setSelectedAlert(alert)}
                  className={`w-full p-3 border rounded-xl text-left transition-all flex flex-col gap-1.5 ${
                    selectedAlert?.id === alert.id 
                      ? 'border-safe bg-safe/5' 
                      : 'border-border-purple hover:bg-bg-card'
                  }`}
                >
                  <span className="text-xs font-bold text-text-primary">{alert.user_name}</span>
                  <span className="text-[9px] font-mono text-text-secondary">ID: {alert.id.substring(0,8)}...</span>
                </button>
              ))}
            </div>

            {selectedAlert && (
              <div className="border-t border-border-purple/50 pt-4 flex flex-col gap-3.5 mt-2">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wider">Target Details</h3>
                
                <div className="flex items-center gap-2.5 text-xs text-text-secondary">
                  <Clock className="w-4 h-4 text-accent-bright shrink-0" />
                  <span>Time: <span className="text-text-primary font-mono">{new Date(selectedAlert.triggered_at).toLocaleTimeString()}</span></span>
                </div>

                <div className="flex items-center gap-2.5 text-xs text-text-secondary">
                  <ShieldAlert className="w-4 h-4 text-accent-bright shrink-0" />
                  <span className="capitalize">Method: <span className="text-text-primary font-semibold">{selectedAlert.trigger_method.replace('_', ' ')}</span></span>
                </div>

                <a
                  href={`tel:${selectedAlert.user_phone}`}
                  className="w-full py-2.5 bg-safe hover:bg-opacity-95 text-bg-primary font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md"
                >
                  <Phone className="w-4 h-4 fill-bg-primary text-bg-primary" />
                  Contact User (Call)
                </a>
              </div>
            )}
          </div>

          {/* Map canvas */}
          {selectedAlert && (
            <div className="safety-card md:col-span-8 flex flex-col gap-4 min-h-[360px]">
              <div className="flex items-center justify-between border-b border-border-purple pb-2.5">
                <h2 className="font-bold text-text-primary text-sm uppercase tracking-wider">
                  Live SOS Tracking: <span className="text-safe">{selectedAlert.user_name}</span>
                </h2>
                <span className="text-[10px] text-safe font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} /> GPS Feed Active
                </span>
              </div>

              <div className="flex-1 bg-[#0b0515] border border-border-purple rounded-xl overflow-hidden relative flex items-center justify-center p-4">
                {/* Simulated map layout grid */}
                <div className="absolute inset-0 opacity-[0.1] pointer-events-none" style={{
                  backgroundImage: `
                    linear-gradient(to right, #2ecc71 1px, transparent 1px),
                    linear-gradient(to bottom, #2ecc71 1px, transparent 1px)
                  `,
                  backgroundSize: '40px 40px'
                }} />

                {/* Target tracking dot overlay */}
                <div className="absolute flex flex-col items-center z-30 pointer-events-none" style={{ left: '260px', top: '160px' }}>
                  <div className="w-6 h-6 rounded-full bg-safe/25 border-2 border-safe flex items-center justify-center relative">
                    <div className="w-6 h-6 rounded-full bg-safe/40 animate-ping absolute" />
                  </div>
                  <span className="bg-bg-card border border-safe text-[8px] font-bold px-1.5 py-0.5 rounded mt-1.5 shadow-lg text-safe whitespace-nowrap">
                    📍 {selectedAlert.user_name} (Active SOS)
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 bg-bg-card/90 border border-border-purple px-3 py-1.5 rounded-lg text-[9px] text-text-secondary select-none">
                  Coordinates: <span className="font-mono text-safe font-bold">{selectedAlert.latitude.toFixed(5)}, {selectedAlert.longitude.toFixed(5)}</span>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
