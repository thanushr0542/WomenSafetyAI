import React, { useEffect, useState } from 'react';
import { 
  Map as MapIcon, 
  Search, 
  Navigation, 
  AlertTriangle, 
  MapPin, 
  Maximize2,
  List,
  Compass,
  AlertCircle
} from 'lucide-react';
import supabase from '../supabaseClient';

export default function MapView() {
  const [unsafeZones, setUnsafeZones] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [userLoc, setUserLoc] = useState({ lat: 37.7749, lng: -122.4194 });
  const [destination, setDestination] = useState('');
  const [routeActive, setRouteActive] = useState(false);
  const [avoidedZonesCount, setAvoidedZonesCount] = useState(0);
  const [googleKeyExists, setGoogleKeyExists] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      // 1. Fetch unsafe zones
      const { data: zones } = await supabase.from('unsafe_zones').select('*');
      if (active && zones) setUnsafeZones(zones);

      // 2. Fetch incidents for heatmap/pins
      const { data: reports } = await supabase.from('incident_reports').select('*');
      if (active && reports) setIncidents(reports);

      setLoading(false);
    };

    fetchData();

    // Geolocation tracking
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (active) {
            setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        },
        (err) => console.log('Location access denied, using simulated dot.')
      );

      // Setup 10-second polling for live GPS location updates via Realtime simulator
      const locInterval = setInterval(() => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition((pos) => {
            if (active) {
              const updatedLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              setUserLoc(updatedLoc);
              // broadcast
              window.dispatchEvent(new CustomEvent('mock_realtime_db', {
                detail: { table: 'sos_events', action: 'update', data: { latitude: updatedLoc.lat, longitude: updatedLoc.lng } }
              }));
            }
          });
        }
      }, 10000);

      return () => {
        active = false;
        clearInterval(locInterval);
      };
    }
  }, []);

  const handleRoutePlanner = (e) => {
    e.preventDefault();
    if (!destination.trim()) return;

    // Simulate route calculation avoiding unsafe zones
    // Count how many zones are nearby our simulated route path
    const count = unsafeZones.filter(z => z.severity === 'high').length;
    setAvoidedZonesCount(count);
    setRouteActive(true);
  };

  const getSeverityColor = (sev) => {
    switch (sev) {
      case 'high': return 'bg-sos/30 border-sos text-sos';
      case 'medium': return 'bg-warning/30 border-warning text-warning';
      default: return 'bg-yellow-500/30 border-yellow-500 text-yellow-500';
    }
  };

  return (
    <div className="h-[calc(100vh-100px)] flex flex-col gap-4 relative">
      
      {/* Search & Action Sidebar Overlay */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch z-10">
        <form onSubmit={handleRoutePlanner} className="flex-1 bg-bg-card border border-border-purple rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center">
          <div className="relative w-full flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
            <input
              type="text"
              placeholder="Enter destination (e.g., Central Station)"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="safety-input w-full py-2.5 text-sm"
              style={{ paddingLeft: '2.5rem' }}
            />
          </div>
          <button
            type="submit"
            className="safety-btn-primary w-full sm:w-auto text-sm shrink-0 whitespace-nowrap"
          >
            <Navigation className="w-4.5 h-4.5 rotate-45" />
            Suggest Safe Route
          </button>
        </form>

        <div className="bg-bg-card border border-border-purple rounded-xl px-5 py-3 flex items-center justify-between gap-6 overflow-x-auto">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-3.5 h-3.5 rounded-full bg-sos/30 border border-sos" />
            <span className="text-text-secondary">High Threat</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="w-3.5 h-3.5 rounded-full bg-warning/30 border border-warning" />
            <span className="text-text-secondary">Medium Threat</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="w-3.5 h-3.5 rounded-full bg-yellow-500/30 border border-yellow-500" />
            <span className="text-text-secondary">Low Threat</span>
          </div>
        </div>
      </div>

      {/* Main Map Box Layout */}
      <div className="flex-1 bg-bg-card border border-border-purple rounded-2xl overflow-hidden relative flex flex-col md:flex-row">
        
        {/* Left Side: Legend/Zones List */}
        <div className="w-full md:w-72 bg-bg-secondary border-b md:border-b-0 md:border-r border-border-purple flex flex-col h-48 md:h-auto overflow-hidden shrink-0">
          <div className="p-4 border-b border-border-purple flex items-center gap-2 text-sm font-bold text-text-primary uppercase tracking-wider shrink-0">
            <List className="w-4 h-4 text-accent-primary" />
            <span>Unsafe Zones List</span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {loading ? (
              <p className="text-xs text-text-secondary">Loading zones...</p>
            ) : unsafeZones.length === 0 ? (
              <p className="text-xs text-text-secondary">No current unsafe zones logged.</p>
            ) : (
              unsafeZones.map((zone) => (
                <div 
                  key={zone.id}
                  className={`p-3 rounded-lg border flex flex-col gap-1 transition-all hover:bg-bg-card ${
                    zone.severity === 'high' ? 'border-sos/25 bg-sos/5' : 
                    zone.severity === 'medium' ? 'border-warning/25 bg-warning/5' : 'border-yellow-500/25 bg-yellow-500/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-text-primary leading-tight truncate max-w-[130px]">{zone.label}</span>
                    <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-mono font-bold ${
                      zone.severity === 'high' ? 'bg-sos/25 text-sos' : 
                      zone.severity === 'medium' ? 'bg-warning/25 text-warning' : 'bg-yellow-500/25 text-yellow-500'
                    }`}>
                      {zone.severity}
                    </span>
                  </div>
                  <p className="text-[10px] text-text-secondary">
                    Radius: <span className="font-semibold text-text-primary">{zone.radius_meters}m</span>
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Side: Map Canvas */}
        <div className="flex-1 relative bg-[#0b0515] overflow-hidden flex items-center justify-center">
          
          {/* Simulated Map Grid Overlay */}
          <div className="absolute inset-0 opacity-[0.15] pointer-events-none" style={{
            backgroundImage: `
              linear-gradient(to right, #9b59b6 1px, transparent 1px),
              linear-gradient(to bottom, #9b59b6 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px'
          }} />

          {/* Simulated Roads/Streets (SVG graphic) */}
          <svg className="absolute inset-0 w-full h-full opacity-35" xmlns="http://www.w3.org/2000/svg">
            {/* Horizontal streets */}
            <line x1="0" y1="100" x2="100%" y2="100" stroke="#3d1f6e" strokeWidth="6" />
            <line x1="0" y1="280" x2="100%" y2="280" stroke="#3d1f6e" strokeWidth="8" />
            <line x1="0" y1="450" x2="100%" y2="450" stroke="#3d1f6e" strokeWidth="6" />
            {/* Vertical streets */}
            <line x1="120" y1="0" x2="120" y2="100%" stroke="#3d1f6e" strokeWidth="6" />
            <line x1="380" y1="0" x2="380" y2="100%" stroke="#3d1f6e" strokeWidth="10" />
            <line x1="680" y1="0" x2="680" y2="100%" stroke="#3d1f6e" strokeWidth="6" />
            {/* Diagonal streets */}
            <line x1="0" y1="0" x2="100%" y2="100%" stroke="#3d1f6e" strokeWidth="4" strokeDasharray="6 4" />
          </svg>

          {/* Render Unsafe Zones (Translucent Circle overlays) */}
          {unsafeZones.map((zone, idx) => {
            // Position them deterministically on our mock grid map relative to index
            const mockX = 150 + (idx * 160) % 400;
            const mockY = 120 + (idx * 130) % 300;
            
            return (
              <div 
                key={zone.id} 
                className="absolute flex items-center justify-center pointer-events-none"
                style={{ left: `${mockX}px`, top: `${mockY}px` }}
              >
                {/* Circle boundary */}
                <div 
                  className={`rounded-full animate-pulse transition-all ${
                    zone.severity === 'high' ? 'bg-sos/15 border-2 border-sos' :
                    zone.severity === 'medium' ? 'bg-warning/15 border border-warning' :
                    'bg-yellow-500/15 border border-yellow-500'
                  }`}
                  style={{ 
                    width: `${Math.max(60, zone.radius_meters / 1.5)}px`, 
                    height: `${Math.max(60, zone.radius_meters / 1.5)}px`,
                    animationDuration: `${2 + idx}s`
                  }}
                />
                {/* Center marker */}
                <div className={`w-1.5 h-1.5 rounded-full absolute ${
                  zone.severity === 'high' ? 'bg-sos' :
                  zone.severity === 'medium' ? 'bg-warning' : 'bg-yellow-500'
                }`} />
              </div>
            );
          })}

          {/* Clustered Incident Heatmap Layer */}
          {incidents.map((incident, idx) => {
            // Position deterministically
            const mockX = 180 + (idx * 120) % 350;
            const mockY = 160 + (idx * 180) % 280;
            return (
              <div
                key={incident.id}
                className="absolute w-8 h-8 rounded-full bg-sos/10 blur-[6px] pointer-events-none"
                style={{ left: `${mockX}px`, top: `${mockY}px` }}
              />
            );
          })}

          {/* User Live GPS Location dot */}
          <div className="absolute flex flex-col items-center z-30" style={{ left: '260px', top: '230px' }}>
            <div className="w-5 h-5 rounded-full bg-accent-primary border-2 border-text-primary shadow-lg flex items-center justify-center relative">
              <div className="w-5 h-5 rounded-full bg-accent-primary/40 animate-ping absolute" />
            </div>
            <span className="bg-bg-card border border-border-purple text-[9px] font-bold px-1.5 py-0.5 rounded mt-1 shadow-lg text-accent-bright whitespace-nowrap">
              Jane (You)
            </span>
          </div>

          {/* Safe Route Overlay */}
          {routeActive && (
            <>
              {/* Destination pin */}
              <div className="absolute flex flex-col items-center z-30 animate-bounce" style={{ left: '550px', top: '150px' }}>
                <MapPin className="w-7 h-7 text-safe fill-safe/25" />
                <span className="bg-bg-card border border-border-purple text-[9px] font-bold px-1.5 py-0.5 rounded mt-1 shadow-lg text-safe whitespace-nowrap">
                  {destination}
                </span>
              </div>

              {/* Direct Path vs Safe Path SVG drawing */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                {/* 1. Unsafe Route (Red, dotted, direct) */}
                <path d="M 270 240 L 560 160" stroke="#e53935" strokeWidth="2.5" strokeDasharray="5 5" opacity="0.65" />
                
                {/* 2. Safe Route (Green, solid, avoiding circles) */}
                <path d="M 270 240 L 380 280 L 500 280 L 560 160" stroke="#2ecc71" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" className="animate-pulse" style={{ animationDuration: '3s' }} />
              </svg>

              {/* Routing avoidance details card */}
              <div className="absolute bottom-4 right-4 bg-bg-card/95 border border-border-purple p-4 rounded-xl shadow-2xl max-w-xs z-30 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-safe shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-safe uppercase tracking-wider">Safe Route Active</h4>
                  <p className="text-[10px] text-text-secondary mt-1 leading-normal">
                    Successfully generated route avoiding <span className="text-sos font-bold">{avoidedZonesCount} high-risk unsafe zones</span> in this geographic grid.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* GPS Info box */}
          <div className="absolute top-4 left-4 bg-bg-card/85 backdrop-blur-sm border border-border-purple px-3.5 py-2 rounded-xl shadow-lg z-20 text-[10px] font-mono flex items-center gap-2">
            <Compass className="w-4 h-4 text-accent-primary animate-spin" style={{ animationDuration: '6s' }} />
            <span>Map coordinates locked to GPS dot.</span>
          </div>

          <div className="absolute bottom-4 left-4 bg-bg-card/85 backdrop-blur-sm border border-border-purple px-3 py-1.5 rounded-lg text-[10px] text-text-secondary">
            Simulator mode: Dragging is simulated.
          </div>
        </div>

      </div>

    </div>
  );
}
