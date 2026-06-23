import React, { useEffect, useState } from 'react';
import { FileText, Plus, MapPin, Calendar, Compass, AlertCircle, Eye } from 'lucide-react';
import supabase from '../supabaseClient';

export default function IncidentReports() {
  const [reports, setReports] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeOfIncident, setTimeOfIncident] = useState(new Date().toISOString().substring(0, 16));
  const [latitude, setLatitude] = useState(37.7749);
  const [longitude, setLongitude] = useState(-122.4194);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    const fetchReports = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      setUserId(session.user.id);

      const { data, error: fetchErr } = await supabase
        .from('incident_reports')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (active) {
        if (fetchErr) setError(fetchErr.message);
        else setReports(data || []);
        setLoading(false);
      }
    };

    fetchReports();

    // Auto-fill GPS coords
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (active) {
            setLatitude(pos.coords.latitude);
            setLongitude(pos.coords.longitude);
          }
        },
        (err) => console.log('Location access denied for report scaffolding.')
      );
    }

    return () => { active = false; };
  }, []);

  const handleGPSAutoFill = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude);
          setLongitude(pos.coords.longitude);
        },
        (err) => {
          setError('Failed to fetch GPS coordinates. Please enter manually.');
        }
      );
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!title.trim() || !description.trim()) {
      setError('Please fill in both Title and Description.');
      return;
    }

    try {
      const { data, error: insertErr } = await supabase
        .from('incident_reports')
        .insert({
          user_id: userId,
          title,
          description,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          time_of_incident: new Date(timeOfIncident).toISOString()
        })
        .select();

      if (insertErr) throw insertErr;

      if (data && data.length > 0) {
        setReports([data[0], ...reports]);
        setTitle('');
        setDescription('');
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit report');
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Incident Reports</h1>
          <p className="text-xs text-text-secondary mt-1">
            Log encounters, dark alleyways, or harassment reports to populate crowdsourced safety maps
          </p>
        </div>
        <FileText className="w-8 h-8 text-accent-primary" />
      </div>

      {error && (
        <div className="p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
          <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-center gap-2.5 text-sm text-safe font-semibold">
          ✓ Incident Report submitted successfully and queued for AI threat analysis.
        </div>
      )}

      {/* Grid: Form & List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        
        {/* Form Panel */}
        <div className="safety-card flex flex-col gap-4 md:col-span-1">
          <h2 className="font-bold text-text-primary text-base flex items-center gap-2">
            <Plus className="w-5 h-5 text-accent-primary" /> File New Report
          </h2>

          <form onSubmit={handleSubmitReport} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Report Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Broken Streetlight / Catcalling"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="safety-input w-full text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Incident Description</label>
              <textarea
                required
                rows="4"
                placeholder="Provide detailed description of what happened..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="safety-input w-full text-xs"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Date & Time</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="datetime-local"
                  required
                  value={timeOfIncident}
                  onChange={(e) => setTimeOfIncident(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            {/* Coordinates Selector */}
            <div className="grid grid-cols-2 gap-3 border-t border-border-purple/40 pt-3">
              <div className="flex flex-col gap-1.5">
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
              <div className="flex flex-col gap-1.5">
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

            <button
              type="button"
              onClick={handleGPSAutoFill}
              className="px-3.5 py-2 bg-bg-secondary hover:bg-bg-card border border-border-purple text-[10px] font-semibold text-text-primary rounded-lg flex items-center justify-center gap-1.5 transition-all"
            >
              <Compass className="w-3.5 h-3.5 text-accent-primary" /> Auto-fill GPS Coordinates
            </button>

            <button
              type="submit"
              className="safety-btn-primary w-full py-2.5 text-xs font-bold mt-2"
            >
              Submit Report
            </button>
          </form>
        </div>

        {/* List Panel */}
        <div className="safety-card flex flex-col gap-4 md:col-span-2 min-h-[300px]">
          <h2 className="font-bold text-text-primary text-base">Your Past Incident Reports</h2>

          {loading ? (
            <p className="text-xs text-text-secondary">Loading reports list...</p>
          ) : reports.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 py-12 text-center text-text-secondary">
              <FileText className="w-12 h-12 text-border-purple mb-3" />
              <p className="text-sm font-semibold">No reports submitted yet</p>
              <p className="text-xs mt-1 max-w-xs leading-relaxed">
                Your filed reports help map safety indexes and warning circles across the community.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {reports.map((report) => (
                <div 
                  key={report.id}
                  className="p-4 bg-bg-secondary border border-border-purple rounded-xl flex flex-col gap-2.5 hover:bg-bg-card/50 transition-all"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-border-purple/50 pb-2">
                    <span className="font-bold text-text-primary text-sm truncate">{report.title}</span>
                    <span className="text-[10px] text-text-secondary whitespace-nowrap">
                      {new Date(report.time_of_incident).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs text-text-secondary leading-relaxed pl-1">{report.description}</p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-border-purple/30 pt-2.5 mt-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-accent-bright">
                      <MapPin className="w-3.5 h-3.5 text-accent-primary" />
                      <span>{report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</span>
                    </div>

                    <button
                      onClick={() => {
                        // simulate focus on map
                        window.location.hash = '/map';
                      }}
                      className="px-3 py-1 bg-bg-card border border-border-purple rounded-lg text-[10px] font-semibold text-text-primary flex items-center justify-center gap-1 hover:bg-opacity-80 transition-all"
                    >
                      <Eye className="w-3 h-3 text-accent-bright" /> Pin Preview
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
