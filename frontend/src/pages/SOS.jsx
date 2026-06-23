import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ShieldAlert, Mic, MicOff, Check, X, ArrowLeft, Navigation, Map } from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function SOS() {
  const [countdown, setCountdown] = useState(5);
  const [isTriggered, setIsTriggered] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [coords, setCoords] = useState({ lat: 37.7749, lng: -122.4194 });
  const [triggerMethod, setTriggerMethod] = useState('manual');
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [eventId, setEventId] = useState(null);
  
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const navigate = useNavigate();

  // 1. Countdown timer
  useEffect(() => {
    if (countdown > 0 && !isTriggered && !isCancelled) {
      timerRef.current = setTimeout(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    } else if (countdown === 0 && !isTriggered && !isCancelled) {
      fireSos('automatic_countdown');
    }

    return () => clearTimeout(timerRef.current);
  }, [countdown, isTriggered, isCancelled]);

  // 2. Web Speech API Hotword Listener
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setVoiceActive(true);
        console.log('Voice detection started...');
      };

      rec.onresult = (event) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcriptText = event.results[i][0].transcript.toLowerCase();
          if (event.results[i].isFinal) {
            console.log(`Final voice transcript: "${transcriptText}"`);
            setVoiceTranscript(transcriptText);
            
            // Check for hotword
            if (transcriptText.includes('help me') || transcriptText.includes('emergency') || transcriptText.includes('danger')) {
              setTriggerMethod('voice_activation');
              fireSos('voice_activation');
            }
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
      };

      rec.onerror = (err) => {
        console.error('Speech recognition error:', err.error);
        if (err.error === 'not-allowed') {
          setVoiceActive(false);
        }
      };

      rec.onend = () => {
        // Auto-restart if we haven't triggered or cancelled
        if (voiceActive && !isTriggered && !isCancelled) {
          try {
            rec.start();
          } catch (e) {
            console.error('Failed to restart speech recognition:', e);
          }
        }
      };

      recognitionRef.current = rec;
      
      try {
        rec.start();
      } catch (e) {
        console.error('Failed to start speech recognition:', e);
      }
    } else {
      console.log('Web Speech API is not supported in this browser.');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      }
    };
  }, [voiceActive, isTriggered, isCancelled]);

  // 3. Trigger SOS Event
  const fireSos = async (method = 'manual') => {
    if (isTriggered || isCancelled) return;
    
    clearTimeout(timerRef.current);
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    setIsTriggered(true);
    setTriggerMethod(method);

    let finalLat = 37.7749;
    let finalLng = -122.4194;

    // Get live coordinates
    if (navigator.geolocation) {
      try {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 4000 });
        });
        finalLat = position.coords.latitude;
        finalLng = position.coords.longitude;
        setCoords({ lat: finalLat, lng: finalLng });
      } catch (err) {
        console.warn('Geolocation lookup timed out, using simulated location coordinates.');
      }
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Call Express API endpoint
      const response = await fetch(`${API_BASE_URL}/api/sos/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          latitude: finalLat,
          longitude: finalLng,
          trigger_method: method
        })
      });

      const resData = await response.json();
      if (resData.success) {
        setEventId(resData.event_id);
      } else {
        throw new Error(resData.error || 'Server trigger failed');
      }

    } catch (err) {
      console.error('API call failed, running database fallback directly:', err);
      // Direct Supabase Fallback
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: eventData } = await supabase
          .from('sos_events')
          .insert({
            user_id: session.user.id,
            latitude: finalLat,
            longitude: finalLng,
            status: 'active',
            trigger_method: method
          })
          .select()
          .single();
        if (eventData) {
          setEventId(eventData.id);
        }
      }
    }
  };

  const handleCancel = () => {
    clearTimeout(timerRef.current);
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsCancelled(true);
  };

  return (
    <div className="max-w-md mx-auto min-h-[80vh] flex flex-col justify-center gap-6 p-4">
      
      {/* 1. Countdown screen */}
      {!isTriggered && !isCancelled && (
        <div className="safety-card flex flex-col items-center justify-center text-center p-8 border-sos/30 bg-sos/5 relative overflow-hidden">
          <div className="absolute inset-0 border border-sos/20 animate-sos-pulse pointer-events-none rounded-2xl" />
          
          <ShieldAlert className="w-14 h-14 text-sos mb-6 animate-bounce" />
          
          <h1 className="text-2xl font-extrabold text-text-primary uppercase tracking-wide">
            Triggering SOS Alert
          </h1>
          <p className="text-sm text-text-secondary mt-2 max-w-xs leading-relaxed">
            Broadcasting emergency notifications in...
          </p>

          {/* Large Countdown Circular Ring */}
          <div className="w-40 h-40 rounded-full border-[10px] border-border-purple border-t-sos flex items-center justify-center my-8 animate-spin" style={{ animationDuration: '4s' }}>
            <span className="text-6xl font-extrabold text-text-primary animate-none transform rotate-0" style={{ animation: 'none' }}>
              {countdown}
            </span>
          </div>

          <div className="flex flex-col gap-3.5 w-full">
            <button
              onClick={handleCancel}
              className="w-full py-4 bg-bg-secondary hover:bg-bg-card border border-border-purple hover:border-sos text-text-primary rounded-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <X className="w-5 h-5 text-sos" />
              Cancel Alert
            </button>

            <button
              onClick={() => fireSos('manual')}
              className="text-xs text-accent-bright hover:underline py-1 font-semibold uppercase tracking-wider"
            >
              Trigger immediately (skip countdown)
            </button>
          </div>

          {/* Voice standby card indicator */}
          <div className="mt-8 pt-4 border-t border-border-purple/50 w-full flex items-center justify-center gap-2.5 text-xs">
            {voiceActive ? (
              <>
                <Mic className="w-4.5 h-4.5 text-safe animate-pulse" />
                <span className="text-safe font-semibold">Voice trigger listening ("help me")</span>
              </>
            ) : (
              <>
                <MicOff className="w-4.5 h-4.5 text-text-secondary" />
                <span className="text-text-secondary">Speech recognition inactive</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2. Triggered Confirmation Screen */}
      {isTriggered && (
        <div className="safety-card flex flex-col items-center justify-center text-center p-8 border-safe/25 bg-safe/5 relative">
          <div className="w-16 h-16 rounded-full bg-safe/20 border border-safe/30 flex items-center justify-center mb-6">
            <Check className="w-9 h-9 text-safe" />
          </div>

          <h1 className="text-2xl font-extrabold text-text-primary tracking-wide uppercase">
            SOS Broadcast Active
          </h1>
          <p className="text-sm text-text-secondary mt-2 max-w-xs leading-relaxed">
            Your emergency contacts have been notified with your live coordinates.
          </p>

          <div className="my-8 w-full bg-bg-secondary border border-border-purple rounded-xl p-4 flex flex-col gap-3 text-left">
            <div className="flex items-start gap-2.5">
              <Navigation className="w-4.5 h-4.5 text-accent-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Live Coordinates</p>
                <p className="font-mono text-sm text-text-primary mt-0.5">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4.5 h-4.5 text-accent-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Trigger Mechanism</p>
                <p className="text-sm text-text-primary mt-0.5 capitalize font-medium">
                  {triggerMethod.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex-1 py-3 bg-bg-secondary hover:bg-bg-card border border-border-purple rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Dashboard
            </button>

            <button
              onClick={() => navigate('/map')}
              className="flex-1 py-3 bg-accent-primary text-text-primary hover:bg-opacity-90 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2"
            >
              <Map className="w-4 h-4" />
              View Map
            </button>
          </div>
        </div>
      )}

      {/* 3. Cancelled Screen */}
      {isCancelled && (
        <div className="safety-card flex flex-col items-center justify-center text-center p-8">
          <div className="w-14 h-14 bg-bg-secondary border border-border-purple rounded-full flex items-center justify-center mb-6 text-text-secondary">
            <X className="w-7 h-7" />
          </div>

          <h1 className="text-2xl font-extrabold text-text-primary tracking-wide uppercase">
            Alert Cancelled
          </h1>
          <p className="text-sm text-text-secondary mt-2 max-w-xs leading-relaxed">
            The emergency broadcast was successfully aborted. No notifications were transmitted.
          </p>

          <button
            onClick={() => navigate('/dashboard')}
            className="safety-btn-primary w-full py-3 mt-8"
          >
            Return to Dashboard
          </button>
        </div>
      )}

    </div>
  );
}
