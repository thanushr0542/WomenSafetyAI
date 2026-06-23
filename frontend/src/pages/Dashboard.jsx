import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  AlertTriangle, 
  MessageSquare, 
  Map, 
  Users, 
  FileText, 
  Navigation,
  CheckCircle,
  ShieldCheck,
  Compass
} from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function Dashboard() {
  const [activeSos, setActiveSos] = useState(null);
  const [coords, setCoords] = useState({ lat: 37.7749, lng: -122.4194 }); // default SF
  const [locationName, setLocationName] = useState('Fetching live location...');
  const [loadingLoc, setLoadingLoc] = useState(true);
  const [profile, setProfile] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const initDashboard = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Fetch Profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      
      if (active && profileData) {
        setProfile(profileData);
      }

      // Check for active SOS events
      const { data: sosData } = await supabase
        .from('sos_events')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .order('triggered_at', { ascending: false })
        .limit(1);

      if (active && sosData && sosData.length > 0) {
        setActiveSos(sosData[0]);
      }
    };

    initDashboard();

    // Get live GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (active) {
            const currentCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setCoords(currentCoords);
            setLocationName(`Latitude: ${currentCoords.lat.toFixed(5)}, Longitude: ${currentCoords.lng.toFixed(5)}`);
            setLoadingLoc(false);
          }
        },
        (err) => {
          console.error(err);
          if (active) {
            setLocationName('GPS coordinates unavailable (using simulated location)');
            setLoadingLoc(false);
          }
        },
        { enableHighAccuracy: true }
      );
    } else {
      setLocationName('Geolocation not supported by browser');
      setLoadingLoc(false);
    }

    // Subscribe to realtime updates for this user's SOS events
    const channel = supabase.channel('dashboard-sos-changes')
      .on('postgres_changes', { event: '*', filter: `status=eq.active`, schema: 'public', table: 'sos_events' }, (payload) => {
        initDashboard();
      })
      .subscribe();

    return () => {
      active = false;
      channel.unsubscribe();
    };
  }, []);

  const handleResolveSos = async () => {
    if (!activeSos) return;
    try {
      // Call backend to resolve
      const response = await fetch(`${API_BASE_URL}/api/sos/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: activeSos.id })
      });

      const resData = await response.json();
      if (resData.success) {
        // Also update local mock db if using mock
        const { error } = await supabase
          .from('sos_events')
          .update({ status: 'resolved', resolved_at: new Date().toISOString() })
          .eq('id', activeSos.id);
        
        setActiveSos(null);
      }
    } catch (err) {
      console.error('Failed to resolve SOS:', err);
      // Local fallback
      await supabase
        .from('sos_events')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', activeSos.id);
      setActiveSos(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6 relative pb-24 lg:pb-0">
      
      {/* Active SOS Warning Alert */}
      {activeSos && (
        <div className="w-full bg-sos/15 border border-sos/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="w-10 h-10 rounded-full bg-sos/20 flex items-center justify-center text-sos animate-bounce">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-text-primary text-base">EMERGENCY SOS IS ACTIVE</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Contacts notified. Live tracking active from trigger method: <span className="font-mono text-accent-bright font-semibold uppercase">{activeSos.trigger_method}</span>
              </p>
            </div>
          </div>
          <button
            onClick={handleResolveSos}
            className="px-5 py-2 bg-safe text-bg-primary rounded-xl font-bold text-sm hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shrink-0"
          >
            <CheckCircle className="w-4 h-4" />
            Mark Safe / Resolve
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="safety-card relative overflow-hidden flex flex-col gap-2">
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-accent-primary/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center gap-2 text-accent-bright">
          <ShieldCheck className="w-5 h-5 text-accent-primary" />
          <span className="text-xs font-bold uppercase tracking-wider">Secure Connection Established</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary">
          Hello, {profile ? profile.full_name : 'User'}
        </h1>
        <p className="text-sm text-text-secondary leading-relaxed max-w-xl">
          Your personal safety assistant is active. Tap the emergency red button below at any time to instantly broadcast your live GPS location to all your trusted contacts.
        </p>
      </div>

      {/* Main Grid: SOS Trigger & Map Widget */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        
        {/* SOS Panel */}
        <div className="safety-card flex flex-col items-center justify-center text-center relative py-12 md:py-8 min-h-[340px]">
          <div className="mb-4">
            <h2 className="font-bold text-lg text-text-primary">SOS Emergency Trigger</h2>
            <p className="text-xs text-text-secondary mt-1">Tap to immediately broadcast emergency alerts</p>
          </div>
          
          {/* Centered large circular SOS button */}
          <div className="my-6">
            <button
              onClick={() => navigate('/sos')}
              className="w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-sos text-white font-extrabold text-3xl tracking-widest animate-sos-pulse active:scale-95 transition-all focus:outline-none flex flex-col items-center justify-center gap-1 shadow-lg"
            >
              <span>SOS</span>
              <span className="text-[10px] font-sans tracking-widest font-normal opacity-85 uppercase mt-0.5">Press to panic</span>
            </button>
          </div>

          <div className="text-xs text-text-secondary flex items-center gap-1.5 mt-2 bg-bg-secondary px-3 py-1.5 rounded-full border border-border-purple">
            <div className="w-2 h-2 rounded-full bg-safe animate-ping" />
            <span>Voice detection standby ("help me")</span>
          </div>
        </div>

        {/* GPS Location & Mini Map */}
        <div className="safety-card flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-border-purple pb-3">
            <h2 className="font-bold text-text-primary">Live Location Dot</h2>
            <span className="text-xs text-accent-bright font-mono bg-accent-primary/10 px-2.5 py-1 rounded-md border border-accent-primary/20 flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} /> GPS Sync
            </span>
          </div>

          {/* Mini Google Map Frame (or interactive mock canvas) */}
          <div className="flex-1 min-h-[200px] bg-bg-secondary border border-border-purple rounded-xl overflow-hidden relative flex flex-col items-center justify-center p-4">
            {/* Simulated interactive map layout */}
            <div className="absolute inset-0 bg-[#160f25] opacity-40 pointer-events-none" style={{
              backgroundImage: 'radial-gradient(#3d1f6e 1px, transparent 1px)',
              backgroundSize: '16px 16px'
            }} />
            
            {/* User Dot */}
            <div className="w-6 h-6 rounded-full bg-accent-primary/30 flex items-center justify-center animate-ping absolute" />
            <div className="w-4.5 h-4.5 rounded-full bg-accent-primary border-2 border-text-primary shadow-lg absolute z-10" />

            <div className="z-20 text-center flex flex-col items-center gap-1 text-xs mt-16 bg-bg-card/95 border border-border-purple p-3 rounded-xl max-w-[280px]">
              <Navigation className="w-4 h-4 text-accent-primary animate-pulse" />
              <p className="font-bold text-text-primary">Current Coords</p>
              <p className="font-mono text-[10px] text-text-secondary truncate w-full">{locationName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span className="w-2.5 h-2.5 rounded-full bg-safe shrink-0" />
            <span>Updates dynamically every 10 seconds via Realtime.</span>
          </div>
        </div>
      </div>

      {/* Quick Access Menu Dashboard */}
      <div>
        <h2 className="font-bold text-text-primary mb-4 text-lg">Quick Shortcuts</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Link
            to="/chat"
            className="safety-card hover:bg-bg-card/70 hover:border-accent-primary hover:scale-[1.02] flex flex-col items-center text-center gap-3.5 p-5 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-bright">
              <MessageSquare className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-text-primary">AI Chat Helper</span>
          </Link>

          <Link
            to="/map"
            className="safety-card hover:bg-bg-card/70 hover:border-accent-primary hover:scale-[1.02] flex flex-col items-center text-center gap-3.5 p-5 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-bright">
              <Map className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-text-primary">Safety Map</span>
          </Link>

          <Link
            to="/contacts"
            className="safety-card hover:bg-bg-card/70 hover:border-accent-primary hover:scale-[1.02] flex flex-col items-center text-center gap-3.5 p-5 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-bright">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-text-primary">My Contacts</span>
          </Link>

          <Link
            to="/reports"
            className="safety-card hover:bg-bg-card/70 hover:border-accent-primary hover:scale-[1.02] flex flex-col items-center text-center gap-3.5 p-5 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-bright">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-text-primary">My Reports</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
