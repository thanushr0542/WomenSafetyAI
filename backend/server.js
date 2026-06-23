import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import twilio from 'twilio';
import Anthropic from '@anthropic-ai/sdk';
import ws from 'ws';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
let supabase = null;

if (supabaseUrl && supabaseServiceKey && !supabaseUrl.includes('your-supabase-project') && !supabaseServiceKey.includes('your-supabase-service-role-key')) {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
      realtime: {
        transport: ws
      }
    });
    console.log('✅ Supabase client initialized successfully.');
  } catch (error) {
    console.error('❌ Failed to initialize Supabase client:', error.message);
  }
} else {
  console.log('⚠️ Running in local mock database mode because valid Supabase credentials were not provided.');
}

// Initialize Twilio
let twilioClient = null;
const isTwilioConfigured = process.env.TWILIO_ACCOUNT_SID && 
                           process.env.TWILIO_AUTH_TOKEN && 
                           process.env.TWILIO_PHONE_NUMBER &&
                           !process.env.TWILIO_ACCOUNT_SID.includes('your-');

if (isTwilioConfigured) {
  try {
    twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    console.log('✅ Twilio client initialized successfully.');
  } catch (error) {
    console.error('❌ Failed to initialize Twilio client:', error.message);
  }
} else {
  console.log('⚠️ Running in Twilio mock mode (SMS alerts will be logged to console).');
}

// Initialize Anthropic (Claude)
let anthropic = null;
const isClaudeConfigured = process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('your-');

if (isClaudeConfigured) {
  try {
    anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    console.log('✅ Anthropic Claude client initialized successfully.');
  } catch (error) {
    console.error('❌ Failed to initialize Anthropic client:', error.message);
  }
} else {
  console.log('⚠️ Running in Claude mock mode (simulated response triggers will be used).');
}

// Initialize Groq AI
const groqApiKey = process.env.GROQ_API_KEY;
const isGroqConfigured = groqApiKey && !groqApiKey.includes('your-');

if (isGroqConfigured) {
  console.log('✅ Groq AI client configured successfully.');
} else {
  console.log('⚠️ Groq AI is not configured (will use Claude or fallback mock mode).');
}

// --- Local Memory Cache for Mock Mode ---
const mockDb = {
  profiles: [
    { id: 'admin-111', full_name: 'System Admin', phone: '+1234567890', role: 'admin' },
    { id: 'police-222', full_name: 'Officer Davis', phone: '+1122334455', role: 'police' },
    { id: 'user-333', full_name: 'Jane Doe', phone: '+15555555555', role: 'user' }
  ],
  trusted_contacts: [
    { id: 'contact-1', user_id: 'user-333', name: 'Emergency Contact 1', phone: '+15550001111', email: 'contact1@safety.com', notify_sms: true },
    { id: 'contact-2', user_id: 'user-333', name: 'Emergency Contact 2', phone: '+15550002222', email: 'contact2@safety.com', notify_sms: true }
  ],
  sos_events: [],
  incident_reports: [
    { id: 'report-1', user_id: 'user-333', title: 'Suspicious Activity', description: 'A group of people were following women near the Central park alleyway around 9 PM.', latitude: 37.7749, longitude: -122.4194, time_of_incident: new Date().toISOString() },
    { id: 'report-2', user_id: 'user-333', title: 'Street light out & harassment', description: 'Dark alleyway with broken street lights, encountered verbal harassment.', latitude: 37.7833, longitude: -122.4167, time_of_incident: new Date().toISOString() }
  ],
  unsafe_zones: [
    { id: 'zone-1', label: 'Dark Alleyway Hazard', latitude: 37.7749, longitude: -122.4194, radius_meters: 100, severity: 'high', source: 'manual' },
    { id: 'zone-2', label: 'Unlit Park Pathways', latitude: 37.7833, longitude: -122.4167, radius_meters: 150, severity: 'medium', source: 'time_of_day' }
  ],
  chat_sessions: []
};

// Helper to normalize phone numbers to E.164 format for Twilio
const normalizePhoneNumber = (phone) => {
  if (!phone) return '';
  // Remove all non-digit characters except '+'
  let cleaned = phone.replace(/[^\d+]/g, '');
  // If it starts with '+', it's already in international format
  if (cleaned.startsWith('+')) {
    return cleaned;
  }
  // If it's a 10-digit number, assume India (+91)
  if (cleaned.length === 10) {
    return `+91${cleaned}`;
  }
  // If it has 12 digits and starts with 91, prepend '+'
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return `+${cleaned}`;
  }
  // Otherwise, ensure it starts with '+'
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
};

// Helper middleware for auth checks in mock/real mode
const checkRole = async (userId, allowedRoles) => {
  if (!userId) return false;
  if (!supabase) {
    const user = mockDb.profiles.find(p => p.id === userId);
    return user && allowedRoles.includes(user.role);
  }
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();
    if (error || !profile) return false;
    return allowedRoles.includes(profile.role);
  } catch {
    return false;
  }
};

// --- API ROUTES ---

/*
 * POST /api/sos/trigger
 * Triggers an SOS event, inserts into DB, and sends Twilio SMS to trusted contacts.
 */
app.post('/api/sos/trigger', async (req, res) => {
  const { user_id, latitude, longitude, trigger_method } = req.body;
  if (!user_id || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'Missing required parameters: user_id, latitude, longitude' });
  }

  console.log(`🚨 SOS Triggered by user ${user_id} via ${trigger_method || 'manual'} at [${latitude}, ${longitude}]`);

  try {
    let newEventId = crypto.randomUUID ? crypto.randomUUID() : `event-${Date.now()}`;
    let userName = 'A safety platform user';
    let contacts = [];

    if (supabase) {
      // 1. Insert into DB
      const { data: eventData, error: eventError } = await supabase
        .from('sos_events')
        .insert({
          user_id,
          latitude,
          longitude,
          trigger_method: trigger_method || 'manual',
          status: 'active'
        })
        .select()
        .single();
      
      if (eventError) throw eventError;
      newEventId = eventData.id;

      // 2. Fetch User Profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user_id)
        .single();
      if (profileData) userName = profileData.full_name;

      // 3. Fetch Trusted Contacts
      const { data: contactsData } = await supabase
        .from('trusted_contacts')
        .select('name, phone')
        .eq('user_id', user_id)
        .eq('notify_sms', true);
      if (contactsData) contacts = contactsData;

    } else {
      // Mock flow
      const profile = mockDb.profiles.find(p => p.id === user_id);
      if (profile) userName = profile.full_name;
      contacts = mockDb.trusted_contacts.filter(c => c.user_id === user_id && c.notify_sms);

      const mockEvent = {
        id: newEventId,
        user_id,
        latitude,
        longitude,
        status: 'active',
        trigger_method: trigger_method || 'manual',
        triggered_at: new Date().toISOString()
      };
      mockDb.sos_events.push(mockEvent);
    }

    // 4. Send SMS to each contact
    const smsBody = `🚨 EMERGENCY: ${userName} has triggered an SOS alert. Live location: https://maps.google.com/?q=${latitude},${longitude} — Women Safety AI`;

    const smsPromises = contacts.map(contact => {
      const recipientPhone = normalizePhoneNumber(contact.phone);
      console.log(`Sending SMS to ${contact.name} (${recipientPhone})`);
      if (twilioClient) {
        return twilioClient.messages.create({
          body: smsBody,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: recipientPhone
        }).then(msg => {
          console.log(`✅ SMS successfully sent to ${contact.name}! SID: ${msg.sid}`);
          return { recipient: contact.name, status: 'sent', sid: msg.sid };
        }).catch(err => {
          console.error(`❌ Failed to send SMS to ${contact.name}:`, err.message);
          return { recipient: contact.name, status: 'failed', error: err.message };
        });
      } else {
        // Simulated output
        console.log(`[SIMULATED SMS to ${contact.phone}]: "${smsBody}"`);
        return Promise.resolve({ recipient: contact.name, status: 'simulated' });
      }
    });

    const smsResults = await Promise.all(smsPromises);

    res.status(200).json({
      success: true,
      event_id: newEventId,
      sms_status: smsResults
    });

  } catch (error) {
    console.error('SOS Trigger Error:', error.message);
    res.status(500).json({ error: 'Failed to trigger SOS alert', details: error.message });
  }
});

/*
 * POST /api/sos/resolve
 * Resolves an active SOS alert.
 */
app.post('/api/sos/resolve', async (req, res) => {
  const { event_id } = req.body;
  if (!event_id) {
    return res.status(400).json({ error: 'Missing parameter: event_id' });
  }

  console.log(`Resolving SOS Event ${event_id}`);

  try {
    if (supabase) {
      const { error } = await supabase
        .from('sos_events')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', event_id);
      
      if (error) throw error;
    } else {
      const eventIndex = mockDb.sos_events.findIndex(e => e.id === event_id);
      if (eventIndex !== -1) {
        mockDb.sos_events[eventIndex].status = 'resolved';
        mockDb.sos_events[eventIndex].resolved_at = new Date().toISOString();
      } else {
        return res.status(404).json({ error: 'SOS Event not found' });
      }
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Resolve SOS Error:', error.message);
    res.status(500).json({ error: 'Failed to resolve SOS alert', details: error.message });
  }
});

/*
 * POST /api/ai/chat
 * Calls Anthropic Claude to respond to safety queries, saving session content.
 */
app.post('/api/ai/chat', async (req, res) => {
  const { messages, user_id } = req.body;
  if (!messages || !Array.isArray(messages) || !user_id) {
    return res.status(400).json({ error: 'Missing parameters: messages array, user_id' });
  }

  const systemInstruction = `You are a women's safety assistant. Provide calm, clear, actionable safety guidance. If the user describes an emergency, always instruct them to press the SOS button immediately. Do not provide harmful content.`;

  console.log(`💬 AI Chat requested by user ${user_id}. Message count: ${messages.length}`);

  try {
    let replyText = '';

    // Check emergency warning triggers in user input
    const lastUserMessage = messages[messages.length - 1]?.content || '';
    const containsEmergency = /danger|help|attack|stalk|follow|threat|police|hurt|stuck|kidnap|rape|kill/i.test(lastUserMessage);

    if (isGroqConfigured) {
      try {
        console.log(`Sending message to Groq: "${lastUserMessage}"`);
        const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'system', content: systemInstruction },
              ...messages.map(m => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content
              }))
            ],
            max_tokens: 800,
            temperature: 0.5
          })
        });

        if (!groqResponse.ok) {
          const errText = await groqResponse.text();
          throw new Error(`Groq API returned ${groqResponse.status}: ${errText}`);
        }

        const groqData = await groqResponse.json();
        replyText = groqData.choices[0]?.message?.content || '';
        console.log(`Received Groq response: "${replyText.substring(0, 60)}..."`);
      } catch (err) {
        console.error('Groq Chat Error:', err.message);
        replyText = `I encountered an issue connecting to the safety copilot service. If you are in immediate danger, please press the SOS button immediately.`;
      }
    } else if (anthropic) {
      // Call Claude API
      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 800,
        system: systemInstruction,
        messages: messages.map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content
        }))
      });
      replyText = response.content[0].text;
    } else {
      // Mock responses
      if (containsEmergency) {
        replyText = `🚨 **WARNING: YOU MIGHT BE IN DANGER.** Please remain calm but act quickly. If you are in immediate threat, press the red **SOS Button** on your screen right away. It will alert your trusted contacts with your GPS coordinates and notify safety responders. If you can, call local emergency services (100 / 112) or move to a crowded, well-lit public area.`;
      } else {
        // General safety replies
        const queries = lastUserMessage.toLowerCase();
        if (queries.includes('route') || queries.includes('walk') || queries.includes('travel')) {
          replyText = `When traveling alone, try to stick to well-lit main streets. Use our Safety Map to look up active incident heatmaps and auto-plan routes that avoid flagged unsafe zones. Always share your live trip tracker link with a friend before leaving.`;
        } else if (queries.includes('contact') || queries.includes('sms')) {
          replyText = `To add trusted contacts, head over to the "My Contacts" page. Enter their name, phone number, and email. Ensure "Notify via SMS" is checked so they receive instant GPS alerts whenever you activate the SOS panic button.`;
        } else {
          replyText = `Hello! I am your AI Safety Assistant. I can help guide you on safety tips, tell you how to set up your profile, or recommend travel best practices. Remember, if you are ever in an emergency, please tap the SOS button immediately.`;
        }
      }
    }

    // Append reply to database
    const updatedMessages = [...messages, { role: 'assistant', content: replyText }];

    if (supabase) {
      // Upsert Chat session
      // Check if session exists first or use upsert
      const { data: existingSession } = await supabase
        .from('chat_sessions')
        .select('id')
        .eq('user_id', user_id)
        .limit(1);

      if (existingSession && existingSession.length > 0) {
        await supabase
          .from('chat_sessions')
          .update({ messages: updatedMessages })
          .eq('user_id', user_id);
      } else {
        await supabase
          .from('chat_sessions')
          .insert({ user_id, messages: updatedMessages });
      }
    } else {
      const sessionIndex = mockDb.chat_sessions.findIndex(s => s.user_id === user_id);
      if (sessionIndex !== -1) {
        mockDb.chat_sessions[sessionIndex].messages = updatedMessages;
      } else {
        mockDb.chat_sessions.push({
          id: `chat-${Date.now()}`,
          user_id,
          messages: updatedMessages,
          created_at: new Date().toISOString()
        });
      }
    }

    res.status(200).json({ reply: replyText });

  } catch (error) {
    console.error('Claude Chat Error:', error.message);
    res.status(500).json({ error: 'Failed to process AI chat', details: error.message });
  }
});

/*
 * POST /api/ai/generate-zones
 * AI tool to convert incident reports into designated Unsafe Zones.
 * Restructured for admin-only validation.
 */
app.post('/api/ai/generate-zones', async (req, res) => {
  const { admin_id } = req.body;
  if (!admin_id) {
    return res.status(400).json({ error: 'Missing parameter: admin_id' });
  }

  // 1. Check if user is an admin
  const isAdmin = await checkRole(admin_id, ['admin']);
  if (!isAdmin) {
    return res.status(403).json({ error: 'Unauthorized. Action requires administrator privileges.' });
  }

  console.log(`⚙️ AI Unsafe Zone generation initiated by admin ${admin_id}`);

  try {
    let reports = [];
    if (supabase) {
      const { data, error } = await supabase
        .from('incident_reports')
        .select('title, description, latitude, longitude, time_of_incident')
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      reports = data;
    } else {
      reports = mockDb.incident_reports;
    }

    if (reports.length === 0) {
      return res.status(200).json({ zones_created: 0, message: 'No incident reports found to analyze.' });
    }

    let parsedZones = [];

    if (isGroqConfigured) {
      try {
        const prompt = `You are a spatial crime risk analyst. Below is a JSON list of recent local crime and harassment reports.
Identify geographical risk clusters where multiple incidents occur near each other, or areas of high severity.
Return a clean, valid JSON array of suggested unsafe zones to monitor.
Each zone object must contain exactly:
- label: string (brief description of why it's unsafe, e.g., "Park Harassment Hotspot")
- latitude: number
- longitude: number
- radius_meters: number (estimate zone size, min 50, max 500)
- severity: string (must be exactly 'high', 'medium', or 'low')

JSON Schema to output:
[
  { "label": "...", "latitude": 37.77, "longitude": -122.41, "radius_meters": 150, "severity": "high" }
]

Only return the raw JSON array. Do not include markdown code block syntax, conversational text, or introductions.

Reports data:
${JSON.stringify(reports, null, 2)}`;

        const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'user', content: prompt }
            ],
            max_tokens: 1500,
            temperature: 0.2
          })
        });

        if (!groqResponse.ok) {
          const errText = await groqResponse.text();
          throw new Error(`Groq API returned ${groqResponse.status}: ${errText}`);
        }

        const groqData = await groqResponse.json();
        const responseText = (groqData.choices[0]?.message?.content || '').trim();
        
        // Attempt to strip potential markdown codeblocks if Groq included them anyway
        const jsonStart = responseText.indexOf('[');
        const jsonEnd = responseText.lastIndexOf(']');
        if (jsonStart !== -1 && jsonEnd !== -1) {
          parsedZones = JSON.parse(responseText.substring(jsonStart, jsonEnd + 1));
        } else {
          parsedZones = JSON.parse(responseText);
        }
      } catch (err) {
        console.error('Groq Threat Analysis Error:', err.message);
        // Mock fallback
        parsedZones = reports.map((r, i) => ({
          label: `AI Zone (Fallback): ${r.title}`,
          latitude: r.latitude + (Math.random() - 0.5) * 0.002,
          longitude: r.longitude + (Math.random() - 0.5) * 0.002,
          radius_meters: Math.floor(Math.random() * 150) + 75,
          severity: i % 2 === 0 ? 'high' : 'medium'
        }));
      }
    } else if (anthropic) {
      // Analyze with Claude
      const prompt = `You are a spatial crime risk analyst. Below is a JSON list of recent local crime and harassment reports.
Identify geographical risk clusters where multiple incidents occur near each other, or areas of high severity.
Return a clean, valid JSON array of suggested unsafe zones to monitor.
Each zone object must contain exactly:
- label: string (brief description of why it's unsafe, e.g., "Park Harassment Hotspot")
- latitude: number
- longitude: number
- radius_meters: number (estimate zone size, min 50, max 500)
- severity: string (must be exactly 'high', 'medium', or 'low')

JSON Schema to output:
[
  { "label": "...", "latitude": 37.77, "longitude": -122.41, "radius_meters": 150, "severity": "high" }
]

Only return the raw JSON array. Do not include markdown code block syntax, conversational text, or introductions.

Reports data:
${JSON.stringify(reports, null, 2)}`;

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      });

      const responseText = response.content[0].text.trim();
      
      // Attempt to strip potential markdown codeblocks if Claude included them anyway
      const jsonStart = responseText.indexOf('[');
      const jsonEnd = responseText.lastIndexOf(']');
      if (jsonStart !== -1 && jsonEnd !== -1) {
        parsedZones = JSON.parse(responseText.substring(jsonStart, jsonEnd + 1));
      } else {
        parsedZones = JSON.parse(responseText);
      }
    } else {
      // Mock generation by clustering report lat/longs
      console.log('Simulating AI zone generation from reports...');
      parsedZones = reports.map((r, i) => ({
        label: `AI Zone: ${r.title}`,
        latitude: r.latitude + (Math.random() - 0.5) * 0.002, // slightly offset
        longitude: r.longitude + (Math.random() - 0.5) * 0.002,
        radius_meters: Math.floor(Math.random() * 150) + 75,
        severity: i % 2 === 0 ? 'high' : 'medium'
      }));
    }

    // 2. Insert zones into DB
    let zonesCreatedCount = 0;
    if (parsedZones && parsedZones.length > 0) {
      if (supabase) {
        const insertData = parsedZones.map(z => ({
          label: z.label,
          latitude: z.latitude,
          longitude: z.longitude,
          radius_meters: z.radius_meters || 100,
          severity: z.severity || 'medium',
          source: 'ai_generated'
        }));
        
        const { error } = await supabase
          .from('unsafe_zones')
          .insert(insertData);
        if (error) throw error;
        zonesCreatedCount = insertData.length;
      } else {
        parsedZones.forEach(z => {
          mockDb.unsafe_zones.push({
            id: `ai-zone-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            label: z.label,
            latitude: z.latitude,
            longitude: z.longitude,
            radius_meters: z.radius_meters || 100,
            severity: z.severity || 'medium',
            source: 'ai_generated',
            created_at: new Date().toISOString()
          });
        });
        zonesCreatedCount = parsedZones.length;
      }
    }

    res.status(200).json({ zones_created: zonesCreatedCount });

  } catch (error) {
    console.error('AI Zone Gen Error:', error.message);
    res.status(500).json({ error: 'Failed to generate unsafe zones', details: error.message });
  }
});

/*
 * GET /api/police/sos-live
 * Fetches all active SOS alerts. Requires police or admin roles.
 */
app.get('/api/police/sos-live', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const userId = authHeader.replace('Bearer ', '').trim();

  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized. Missing User authorization token.' });
  }

  const isAuthorized = await checkRole(userId, ['police', 'admin']);
  if (!isAuthorized) {
    return res.status(403).json({ error: 'Forbidden. Access restricted to Police or Admin profiles.' });
  }

  console.log(`👮 Live SOS feed read by user ${userId}`);

  try {
    let activeEvents = [];

    if (supabase) {
      const { data, error } = await supabase
        .from('sos_events')
        .select(`
          id,
          latitude,
          longitude,
          status,
          triggered_at,
          trigger_method,
          profiles (
            full_name,
            phone
          )
        `)
        .eq('status', 'active');
      
      if (error) throw error;
      
      // format response
      activeEvents = data.map(e => ({
        id: e.id,
        latitude: e.latitude,
        longitude: e.longitude,
        status: e.status,
        triggered_at: e.triggered_at,
        trigger_method: e.trigger_method,
        user_name: e.profiles ? e.profiles.full_name : 'Unknown User',
        user_phone: e.profiles ? e.profiles.phone : ''
      }));
    } else {
      activeEvents = mockDb.sos_events
        .filter(e => e.status === 'active')
        .map(e => {
          const profile = mockDb.profiles.find(p => p.id === e.user_id) || {};
          return {
            ...e,
            user_name: profile.full_name || 'Mock User',
            user_phone: profile.phone || ''
          };
        });
    }

    res.status(200).json(activeEvents);
  } catch (error) {
    console.error('Fetch Live SOS Error:', error.message);
    res.status(500).json({ error: 'Failed to fetch live SOS feeds', details: error.message });
  }
});

// Root endpoint and healthcheck
app.get('/', (req, res) => {
  res.status(200).send('Women Safety AI Backend Services - Online');
});

// Launch server
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`🚀 Women Safety AI Server running on port ${PORT}`);
  });
}

export default app;
