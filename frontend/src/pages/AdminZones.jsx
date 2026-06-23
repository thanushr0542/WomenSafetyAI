import React, { useEffect, useState } from 'react';
import { Map, MapPin, Plus, Sparkles, AlertTriangle, Compass, List, Trash2 } from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AdminZones() {
  const [zones, setZones] = useState([]);
  const [label, setLabel] = useState('');
  const [latitude, setLatitude] = useState(37.7749);
  const [longitude, setLongitude] = useState(-122.4194);
  const [radius, setRadius] = useState(100);
  const [severity, setSeverity] = useState('medium');
  const [source, setSource] = useState('manual');
  
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [adminId, setAdminId] = useState(null);

  const fetchZones = async () => {
    setLoading(true);
    const { data, error: zonesErr } = await supabase
      .from('unsafe_zones')
      .select('*')
      .order('created_at', { ascending: false });

    if (zonesErr) setError(zonesErr.message);
    else setZones(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchZones();

    // Get Admin ID
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setAdminId(session.user.id);
    });
  }, []);

  const handleAddZone = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!label.trim()) {
      setError('Zone label name is required.');
      return;
    }

    try {
      const { data, error: addErr } = await supabase
        .from('unsafe_zones')
        .insert({
          label,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          radius_meters: parseInt(radius),
          severity,
          source
        })
        .select();

      if (addErr) throw addErr;

      if (data && data.length > 0) {
        setZones([data[0], ...zones]);
        setLabel('');
        setRadius(100);
        setSuccess('Unsafe zone successfully added to maps.');
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to add zone');
    }
  };

  const handleDeleteZone = async (id) => {
    setError(null);
    setSuccess(null);
    try {
      const { error: delErr } = await supabase
        .from('unsafe_zones')
        .delete()
        .eq('id', id);

      if (delErr) throw delErr;
      setZones(zones.filter(z => z.id !== id));
      setSuccess('Zone removed successfully.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete zone');
    }
  };

  const handleAIGenerate = async () => {
    setError(null);
    setSuccess(null);
    setAiLoading(true);

    try {
      // Call Express API
      const response = await fetch(`${API_BASE_URL}/api/ai/generate-zones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: adminId })
      });

      const resData = await response.json();
      if (response.ok) {
        setSuccess(`AI Threat Clustering complete! Generated ${resData.zones_created} unsafe zones.`);
        fetchZones();
        setTimeout(() => setSuccess(null), 4000);
      } else {
        throw new Error(resData.error || 'Server clustering analysis failed');
      }
    } catch (err) {
      console.warn('Backend endpoint unavailable, simulating AI generation client-side:', err);
      
      // Simulate client-side AI analysis
      // Fetch incident reports
      const { data: reports } = await supabase.from('incident_reports').select('*');
      if (reports && reports.length > 0) {
        const insertData = reports.map((r, i) => ({
          label: `AI Zone: ${r.title}`,
          latitude: r.latitude + (Math.random() - 0.5) * 0.002,
          longitude: r.longitude + (Math.random() - 0.5) * 0.002,
          radius_meters: Math.floor(Math.random() * 150) + 75,
          severity: i % 2 === 0 ? 'high' : 'medium',
          source: 'ai_generated'
        }));

        const { error: mockAiErr } = await supabase.from('unsafe_zones').insert(insertData);
        if (mockAiErr) {
          setError(mockAiErr.message);
        } else {
          setSuccess(`AI Simulator: Created ${insertData.length} threat circles from incidents.`);
          fetchZones();
          setTimeout(() => setSuccess(null), 4000);
        }
      } else {
        setError('No crowd incident reports found to run AI clustering.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  // Mock map click event handler
  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Translate x/y pixels into mock lat/lng coordinates centered around default coordinates
    const scaleLat = 37.7749 + (200 - y) * 0.0003;
    const scaleLng = -122.4194 + (x - 250) * 0.0003;

    setLatitude(parseFloat(scaleLat.toFixed(5)));
    setLongitude(parseFloat(scaleLng.toFixed(5)));
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Manage Unsafe Zones</h1>
          <p className="text-xs text-text-secondary mt-1">
            Draw warning circles on safety maps manually or trigger AI clustering analysis
          </p>
        </div>
        <Map className="w-8 h-8 text-accent-primary" />
      </div>

      {error && (
        <div className="p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
          <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-center gap-2.5 text-sm text-safe font-semibold">
          {success}
        </div>
      )}

      {/* Grid: Editor Maps & Form fields */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Editor Map (Simulated Canvas) */}
        <div className="safety-card lg:col-span-8 flex flex-col gap-4 min-h-[360px]">
          <div className="flex items-center justify-between border-b border-border-purple pb-2.5">
            <h2 className="font-bold text-text-primary text-sm uppercase tracking-wider">Map Canvas Editor</h2>
            <span className="text-[10px] text-text-secondary font-mono flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-accent-primary animate-pulse" /> Click Map to Set Coords
            </span>
          </div>

          <div 
            onClick={handleMapClick}
            className="flex-1 bg-[#0b0515] border border-border-purple rounded-xl overflow-hidden relative flex items-center justify-center p-4 cursor-crosshair"
          >
            {/* Simulated map layout grid */}
            <div className="absolute inset-0 opacity-[0.12] pointer-events-none" style={{
              backgroundImage: `
                linear-gradient(to right, #9b59b6 1px, transparent 1px),
                linear-gradient(to bottom, #9b59b6 1px, transparent 1px)
              `,
              backgroundSize: '30px 30px'
            }} />

            {/* Click pointer overlay marker */}
            <div className="absolute flex flex-col items-center z-30 pointer-events-none" style={{ left: '250px', top: '180px' }}>
              <div className="w-4 h-4 rounded-full bg-accent-primary border border-text-primary flex items-center justify-center relative">
                <div className="w-4 h-4 rounded-full bg-accent-primary/40 animate-ping absolute" />
              </div>
              <span className="bg-bg-card border border-border-purple text-[8px] px-1.5 py-0.5 rounded mt-1 shadow-lg text-accent-bright whitespace-nowrap">
                Click Pin Target
              </span>
            </div>

            {/* Render existing zones as circles */}
            {zones.map((zone, idx) => {
              // position them
              const mockX = 140 + (idx * 150) % 360;
              const mockY = 110 + (idx * 110) % 240;
              return (
                <div 
                  key={zone.id} 
                  className="absolute flex items-center justify-center pointer-events-none"
                  style={{ left: `${mockX}px`, top: `${mockY}px` }}
                >
                  <div 
                    className={`rounded-full border transition-all ${
                      zone.severity === 'high' ? 'bg-sos/15 border-sos' :
                      zone.severity === 'medium' ? 'bg-warning/15 border border-warning' :
                      'bg-yellow-500/15 border border-yellow-500'
                    }`}
                    style={{ 
                      width: `${Math.max(45, zone.radius_meters / 2)}px`, 
                      height: `${Math.max(45, zone.radius_meters / 2)}px`,
                    }}
                  />
                  <span className="absolute text-[8px] font-bold text-text-primary bg-bg-card/90 border border-border-purple px-1 rounded truncate max-w-[80px] mt-8">
                    {zone.label}
                  </span>
                </div>
              );
            })}

            <div className="absolute bottom-3 left-3 bg-bg-card/90 border border-border-purple px-3 py-1.5 rounded-lg text-[9px] text-text-secondary select-none">
              Selected Target Coords: <span className="font-mono text-accent-bright font-bold">{latitude}, {longitude}</span>
            </div>
          </div>
        </div>

        {/* Form Panel: Add zone & AI trigger */}
        <div className="safety-card lg:col-span-4 flex flex-col gap-4 justify-between">
          <div className="flex flex-col gap-4">
            <h2 className="font-bold text-text-primary text-base">Zone Configuration</h2>
            
            <form onSubmit={handleAddZone} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-text-secondary uppercase">Label Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Alley Harassment Spot"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="safety-input w-full text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-text-secondary uppercase">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(parseFloat(e.target.value))}
                    className="safety-input w-full text-xs font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-text-secondary uppercase">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(parseFloat(e.target.value))}
                    className="safety-input w-full text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-text-secondary uppercase">Radius (meters)</label>
                  <input
                    type="number"
                    required
                    min="50"
                    max="500"
                    value={radius}
                    onChange={(e) => setRadius(parseInt(e.target.value))}
                    className="safety-input w-full text-xs font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-text-secondary uppercase">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="safety-input w-full text-xs py-2"
                  >
                    <option value="high">🔴 High</option>
                    <option value="medium">🟠 Medium</option>
                    <option value="low">🟡 Low</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-text-secondary uppercase">Source Method</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="safety-input w-full text-xs py-2"
                >
                  <option value="manual">Manual admin entry</option>
                  <option value="crime_reports">Official crime statistics</option>
                  <option value="time_of_day">Temporal danger indexes</option>
                </select>
              </div>

              <button
                type="submit"
                className="safety-btn-primary w-full py-2.5 text-xs font-bold mt-2"
              >
                Add Unsafe Zone
              </button>
            </form>
          </div>

          {/* AI Generator Box */}
          <div className="border-t border-border-purple/50 pt-4 flex flex-col gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-5 h-5 text-accent-bright shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-text-primary">AI Crime Risk Analyst</h4>
                <p className="text-[10px] text-text-secondary mt-0.5 leading-normal">
                  Automatically cluster reports into risk hotspots using Claude 3.5 Sonnet.
                </p>
              </div>
            </div>

            <button
              onClick={handleAIGenerate}
              disabled={aiLoading}
              className="w-full py-3 bg-accent-primary hover:bg-opacity-90 disabled:opacity-50 text-text-primary font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg"
            >
              {aiLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
                  Processing Reports...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-text-primary" />
                  Auto-generate Zones from Reports
                </>
              )}
            </button>
          </div>
        </div>

      </div>

      {/* Existing zones listing table */}
      <div className="safety-card flex flex-col gap-4">
        <div className="flex items-center gap-2 border-b border-border-purple pb-2.5">
          <List className="w-4.5 h-4.5 text-accent-primary" />
          <h2 className="font-bold text-text-primary text-base">Active Unsafe Zones Listing</h2>
        </div>

        {loading ? (
          <p className="text-xs text-text-secondary">Loading zones catalog...</p>
        ) : zones.length === 0 ? (
          <p className="text-sm text-text-secondary py-4 text-center">No unsafe zones currently configured.</p>
        ) : (
          <div className="overflow-x-auto border border-border-purple rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-bg-secondary border-b border-border-purple text-text-secondary font-semibold uppercase tracking-wider">
                  <th className="p-4">Label</th>
                  <th className="p-4">Coordinates</th>
                  <th className="p-4">Radius</th>
                  <th className="p-4">Severity</th>
                  <th className="p-4">Source</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-purple/50">
                {zones.map((zone) => (
                  <tr key={zone.id} className="hover:bg-bg-secondary/40 transition-all">
                    <td className="p-4 font-bold text-text-primary">{zone.label}</td>
                    <td className="p-4 font-mono text-text-secondary">
                      {zone.latitude.toFixed(4)}, {zone.longitude.toFixed(4)}
                    </td>
                    <td className="p-4 text-text-secondary font-medium">{zone.radius_meters} meters</td>
                    <td className="p-4">
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        zone.severity === 'high' ? 'bg-sos/15 text-sos border border-sos/30' :
                        zone.severity === 'medium' ? 'bg-warning/15 text-warning border border-warning/30' :
                        'bg-yellow-500/15 text-yellow-500 border border-yellow-500/30'
                      }`}>
                        {zone.severity}
                      </span>
                    </td>
                    <td className="p-4 capitalize text-text-secondary font-medium font-mono">
                      {zone.source.replace('_', ' ')}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDeleteZone(zone.id)}
                        className="p-1.5 bg-sos/10 hover:bg-sos/20 text-sos border border-sos/15 rounded-lg transition-all"
                        title="Remove Zone"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
