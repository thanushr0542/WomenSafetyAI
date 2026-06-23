import React, { useEffect, useState } from 'react';
import { ShieldAlert, Compass, Navigation, FileText, Download, CheckCircle, AlertCircle } from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function PoliceDashboard() {
  const [activeEvents, setActiveEvents] = useState([]);
  const [reports, setReports] = useState([]);
  const [filterRadius, setFilterRadius] = useState(500); // meters
  const [centerLoc, setCenterLoc] = useState({ lat: 37.7749, lng: -122.4194 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLiveSosData = async () => {
    // Fetch active SOS events
    const { data: sos, error: sosErr } = await supabase
      .from('sos_events')
      .select('*, profiles(full_name, phone)')
      .eq('status', 'active');

    if (sosErr) {
      setError(sosErr.message);
      return;
    }

    // Format events
    const formattedSos = (sos || []).map(e => ({
      id: e.id,
      latitude: e.latitude,
      longitude: e.longitude,
      triggered_at: e.triggered_at,
      trigger_method: e.trigger_method,
      user_name: e.profiles ? e.profiles.full_name : 'Unknown User',
      user_phone: e.profiles ? e.profiles.phone : ''
    }));

    setActiveEvents(formattedSos);

    // Fetch reports
    const { data: logs } = await supabase.from('incident_reports').select('*');
    if (logs) setReports(logs);

    setLoading(false);
  };

  useEffect(() => {
    fetchLiveSosData();

    // Subscribe to realtime updates for active SOS events
    const channel = supabase.channel('police-sos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_events' }, () => {
        fetchLiveSosData();
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, []);

  // Filter reports within the simulated radius
  const filteredReports = reports.filter(r => {
    // Simple Euclidean distance approximation (1 degree lat ~= 111km)
    const ky = 111000;
    const kx = Math.cos(Math.PI * centerLoc.lat / 180.0) * 111000;
    const dy = (r.latitude - centerLoc.lat) * ky;
    const dx = (r.longitude - centerLoc.lng) * kx;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance <= filterRadius;
  });

  const handleResolveSos = async (eventId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/sos/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: eventId })
      });
      const res = await response.json();
      if (res.success) {
        setActiveEvents(activeEvents.filter(e => e.id !== eventId));
      }
    } catch (err) {
      await supabase
        .from('sos_events')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', eventId);
      setActiveEvents(activeEvents.filter(e => e.id !== eventId));
    }
  };

  // Export reports to CSV
  const handleExportCSV = () => {
    if (filteredReports.length === 0) return;

    const headers = ['Report ID', 'Title', 'Description', 'Latitude', 'Longitude', 'Time of Incident'];
    const rows = filteredReports.map(r => [
      r.id,
      `"${r.title.replace(/"/g, '""')}"`,
      `"${r.description.replace(/"/g, '""')}"`,
      r.latitude,
      r.longitude,
      r.time_of_incident
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Women_Safety_Incidents_Radius_${filterRadius}m.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Simulated map click to change filter center coordinates
  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const scaleLat = 37.7749 + (150 - y) * 0.0003;
    const scaleLng = -122.4194 + (x - 220) * 0.0003;

    setCenterLoc({
      lat: parseFloat(scaleLat.toFixed(5)),
      lng: parseFloat(scaleLng.toFixed(5))
    });
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Police Response Dashboard</h1>
          <p className="text-xs text-text-secondary mt-1">
            Real-time emergency dispatch and spatial incident auditing
          </p>
        </div>
        <ShieldAlert className="w-8 h-8 text-teal-400" />
      </div>

      {error && (
        <div className="p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
          <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Grid: Live SOS Map & Area filter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Map visualizer */}
        <div className="safety-card lg:col-span-8 flex flex-col gap-4 min-h-[360px]">
          <div className="flex items-center justify-between border-b border-border-purple pb-2">
            <h2 className="font-bold text-text-primary text-sm uppercase tracking-wider">Realtime Patrol Map</h2>
            <span className="text-[10px] text-teal-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} /> Dispatch Sync
            </span>
          </div>

          <div 
            onClick={handleMapClick}
            className="flex-1 bg-[#0b0515] border border-border-purple rounded-xl overflow-hidden relative flex items-center justify-center p-4 cursor-crosshair"
          >
            {/* Grid overlay */}
            <div className="absolute inset-0 opacity-[0.1] pointer-events-none" style={{
              backgroundImage: `
                linear-gradient(to right, #1abc9c 1px, transparent 1px),
                linear-gradient(to bottom, #1abc9c 1px, transparent 1px)
              `,
              backgroundSize: '40px 40px'
            }} />

            {/* Filter Circle Overlay */}
            <div className="absolute flex items-center justify-center pointer-events-none" style={{ left: '220px', top: '150px' }}>
              <div 
                className="rounded-full border border-teal-500/40 bg-teal-500/5 transition-all flex items-center justify-center"
                style={{ 
                  width: `${Math.max(80, filterRadius / 2)}px`, 
                  height: `${Math.max(80, filterRadius / 2)}px` 
                }}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-teal-400" />
              </div>
              <span className="absolute text-[8px] font-bold text-teal-400 bg-bg-card/95 border border-border-purple px-1.5 py-0.5 rounded mt-12 whitespace-nowrap shadow-lg">
                Audited Area ({filterRadius}m)
              </span>
            </div>

            {/* Render active SOS events on Map */}
            {activeEvents.map((evt, idx) => {
              const mockX = 100 + (idx * 160) % 320;
              const mockY = 80 + (idx * 100) % 200;
              return (
                <div 
                  key={evt.id}
                  className="absolute flex flex-col items-center pointer-events-none z-30"
                  style={{ left: `${mockX}px`, top: `${mockY}px` }}
                >
                  <div className="w-5 h-5 rounded-full bg-sos border-2 border-text-primary shadow-lg flex items-center justify-center relative">
                    <div className="w-5 h-5 rounded-full bg-sos/40 animate-ping absolute" />
                  </div>
                  <span className="bg-bg-card border border-sos text-[8px] font-bold px-1.5 py-0.5 rounded mt-1 shadow-lg text-sos whitespace-nowrap">
                    🚨 SOS: {evt.user_name}
                  </span>
                </div>
              );
            })}

            <div className="absolute bottom-3 left-3 bg-bg-card/90 border border-border-purple px-3 py-1.5 rounded-lg text-[9px] text-text-secondary select-none">
              Audit Center: <span className="font-mono text-teal-400 font-bold">{centerLoc.lat.toFixed(4)}, {centerLoc.lng.toFixed(4)}</span>
            </div>
          </div>
        </div>

        {/* Dispatch Controls & Active SOS List */}
        <div className="safety-card lg:col-span-4 flex flex-col gap-4">
          <h2 className="font-bold text-text-primary text-base">Active Panic Feeds</h2>
          
          <div className="flex-1 overflow-y-auto flex flex-col gap-3 min-h-[180px]">
            {loading ? (
              <p className="text-xs text-text-secondary">Loading live feeds...</p>
            ) : activeEvents.length === 0 ? (
              <div className="text-center text-xs text-text-secondary py-12 flex-1 flex flex-col items-center justify-center gap-2">
                <CheckCircle className="w-10 h-10 text-border-purple" />
                <p className="font-semibold">All Systems Safe</p>
                <p className="text-[10px] mt-0.5">No active SOS alerts currently logged.</p>
              </div>
            ) : (
              activeEvents.map((evt) => (
                <div 
                  key={evt.id}
                  className="p-3 bg-bg-secondary border border-sos/35 rounded-xl flex flex-col gap-2 relative overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-sos truncate max-w-[120px]">{evt.user_name}</span>
                    <span className="text-[8px] font-mono bg-sos/15 text-sos border border-sos/25 px-1 py-0.5 rounded uppercase font-bold tracking-wider">Active SOS</span>
                  </div>
                  <p className="text-[10px] text-text-secondary">
                    Phone: <span className="text-text-primary font-mono">{evt.user_phone || 'N/A'}</span>
                  </p>
                  <div className="flex items-center justify-between gap-2 border-t border-border-purple/30 pt-2 mt-1">
                    <a
                      href={`https://maps.google.com/?q=${evt.latitude},${evt.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[9px] text-accent-bright hover:underline font-mono font-bold flex items-center gap-0.5"
                    >
                      <Navigation className="w-3 h-3 rotate-45 text-accent-primary" /> Locate GPS
                    </a>
                    <button
                      onClick={() => handleResolveSos(evt.id)}
                      className="px-2.5 py-1 bg-safe text-bg-primary rounded text-[9px] font-bold hover:opacity-90 transition-all"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          
          {/* Audit parameters */}
          <div className="border-t border-border-purple/50 pt-4 flex flex-col gap-2.5">
            <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">Geographic Audit</h4>
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] text-text-secondary">
                <span>Filter Radius</span>
                <span className="font-bold text-teal-400 font-mono">{filterRadius}m</span>
              </div>
              <input
                type="range"
                min="100"
                max="1000"
                step="50"
                value={filterRadius}
                onChange={(e) => setFilterRadius(parseInt(e.target.value))}
                className="w-full h-1 bg-bg-secondary rounded-lg appearance-none cursor-pointer accent-teal-500"
              />
            </div>
          </div>
        </div>

      </div>

      {/* Audit report lists & export */}
      <div className="safety-card flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border-purple pb-2.5">
          <div className="flex items-center gap-2">
            <FileText className="w-4.5 h-4.5 text-accent-primary" />
            <h2 className="font-bold text-text-primary text-base">Audited Crime & Harassment Logs ({filteredReports.length})</h2>
          </div>
          
          <button
            onClick={handleExportCSV}
            disabled={filteredReports.length === 0}
            className="px-3.5 py-1.5 bg-bg-card border border-border-purple hover:border-accent-primary hover:text-accent-bright text-text-primary rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" /> Export CSV Log
          </button>
        </div>

        {filteredReports.length === 0 ? (
          <p className="text-xs text-text-secondary py-4 text-center">No reports recorded in this audit radius.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {filteredReports.map((report) => (
              <div 
                key={report.id}
                className="p-3 bg-bg-secondary border border-border-purple rounded-xl flex flex-col gap-2"
              >
                <div className="flex items-start justify-between border-b border-border-purple/30 pb-1.5">
                  <span className="font-bold text-text-primary truncate max-w-[150px]">{report.title}</span>
                  <span className="text-[8px] text-text-secondary font-mono">{new Date(report.time_of_incident).toLocaleDateString()}</span>
                </div>
                <p className="text-[11px] text-text-secondary line-clamp-3 leading-relaxed">{report.description}</p>
                <div className="text-[9px] font-mono text-accent-bright mt-1">
                  Coords: {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
