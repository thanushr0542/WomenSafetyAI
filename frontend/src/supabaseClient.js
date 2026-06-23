import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let supabase;

const isRealSupabase = supabaseUrl && 
                       supabaseAnonKey && 
                       !supabaseUrl.includes('your-supabase-project');

if (isRealSupabase) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log('✅ Supabase client connected successfully.');
  } catch (error) {
    console.error('❌ Failed to connect Supabase client:', error.message);
  }
}

if (!supabase) {
  console.log('⚠️ Running in Local Mock Supabase Client Mode (state persisted in localStorage).');

  // Helper to initialize local storage mock DB
  const initLocalStorage = () => {
    if (!localStorage.getItem('wsa_profiles')) {
      localStorage.setItem('wsa_profiles', JSON.stringify([
        { id: 'usr-jane', full_name: 'Jane Doe', phone: '+1 555-019-2834', role: 'user', created_at: new Date().toISOString() },
        { id: 'adm-sarah', full_name: 'Sarah Admin', phone: '+1 555-019-5555', role: 'admin', created_at: new Date().toISOString() },
        { id: 'pol-davis', full_name: 'Officer Davis', phone: '+1 555-019-9111', role: 'police', created_at: new Date().toISOString() },
        { id: 'tc-john', full_name: 'John Contact', phone: '+1 555-019-7777', role: 'trusted_contact', created_at: new Date().toISOString() }
      ]));
    }
    if (!localStorage.getItem('wsa_contacts')) {
      localStorage.setItem('wsa_contacts', JSON.stringify([
        { id: 'c-1', user_id: 'usr-jane', name: 'Mary Doe (Mom)', phone: '+1 555-123-4567', email: 'mary.doe@example.com', notify_sms: true },
        { id: 'c-2', user_id: 'usr-jane', name: 'Robert Smith (Brother)', phone: '+1 555-987-6543', email: 'robert@example.com', notify_sms: true }
      ]));
    }
    if (!localStorage.getItem('wsa_reports')) {
      localStorage.setItem('wsa_reports', JSON.stringify([
        { id: 'rep-1', user_id: 'usr-jane', title: 'Broken Streetlights', description: 'The alley behind Main Street has zero lighting. Group of suspicious guys hanging around.', latitude: 37.7749, longitude: -122.4194, time_of_incident: new Date(Date.now() - 3600000 * 24).toISOString(), created_at: new Date().toISOString() },
        { id: 'rep-2', user_id: 'usr-jane', title: 'Verbal Harassment', description: 'Encountered catcalling and aggressive behaviour outside the metro exit.', latitude: 37.7833, longitude: -122.4167, time_of_incident: new Date(Date.now() - 3600000 * 6).toISOString(), created_at: new Date().toISOString() }
      ]));
    }
    if (!localStorage.getItem('wsa_zones')) {
      localStorage.setItem('wsa_zones', JSON.stringify([
        { id: 'z-1', label: 'Dark Alleyway Hazard', latitude: 37.7749, longitude: -122.4194, radius_meters: 120, severity: 'high', source: 'manual', created_at: new Date().toISOString() },
        { id: 'z-2', label: 'Unlit Metro Exit Path', latitude: 37.7833, longitude: -122.4167, radius_meters: 200, severity: 'medium', source: 'time_of_day', created_at: new Date().toISOString() }
      ]));
    }
    if (!localStorage.getItem('wsa_events')) {
      localStorage.setItem('wsa_events', JSON.stringify([]));
    }
    if (!localStorage.getItem('wsa_chat')) {
      localStorage.setItem('wsa_chat', JSON.stringify([]));
    }
  };

  initLocalStorage();

  // Mock implementation of Supabase Query Chain
  const getMockData = (table) => JSON.parse(localStorage.getItem(`wsa_${table}`) || '[]');
  const setMockData = (table, data) => localStorage.setItem(`wsa_${table}`, JSON.stringify(data));

  const buildQueryChain = (table) => {
    let data = getMockData(table);
    let filters = [];
    let sortField = null;
    let sortAsc = false;
    let limitCount = null;

    const chain = {
      select: (fields) => {
        // select all fields mock
        return chain;
      },
      eq: (field, value) => {
        filters.push({ field, value });
        return chain;
      },
      order: (field, options = {}) => {
        sortField = field;
        sortAsc = options.ascending !== false;
        return chain;
      },
      limit: (count) => {
        limitCount = count;
        return chain;
      },
      single: async () => {
        const result = await chain.execute();
        return { data: result[0] || null, error: result.length ? null : new Error('Row not found') };
      },
      insert: async (rows) => {
        const tableData = getMockData(table);
        const newRows = (Array.isArray(rows) ? rows : [rows]).map(row => ({
          id: row.id || `mock-${table.substring(0,3)}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          created_at: new Date().toISOString(),
          ...row
        }));
        setMockData(table, [...tableData, ...newRows]);
        
        // Trigger a custom event for realtime mock updates
        window.dispatchEvent(new CustomEvent('mock_realtime_db', { detail: { table, action: 'insert', data: newRows } }));

        return { data: newRows, error: null };
      },
      update: async (updates) => {
        const tableData = getMockData(table);
        let updatedCount = 0;
        const resultData = tableData.map(row => {
          // Check if row matches all filters
          const matches = filters.every(f => row[f.field] === f.value);
          if (matches) {
            updatedCount++;
            const updatedRow = { ...row, ...updates };
            // Trigger realtime update event
            window.dispatchEvent(new CustomEvent('mock_realtime_db', { detail: { table, action: 'update', data: updatedRow } }));
            return updatedRow;
          }
          return row;
        });
        setMockData(table, resultData);
        return { data: resultData.filter(row => filters.every(f => row[f.field] === f.value)), error: null, count: updatedCount };
      },
      delete: async () => {
        const tableData = getMockData(table);
        const deletedData = tableData.filter(row => filters.every(f => row[f.field] === f.value));
        const keptData = tableData.filter(row => !filters.every(f => row[f.field] === f.value));
        setMockData(table, keptData);
        return { data: deletedData, error: null };
      },
      execute: async () => {
        let filtered = data.filter(row => {
          return filters.every(f => {
            // Support reference object check (like profiles profile.id)
            if (f.field.includes('.')) return true;
            return row[f.field] === f.value;
          });
        });

        if (sortField) {
          filtered.sort((a, b) => {
            if (a[sortField] < b[sortField]) return sortAsc ? -1 : 1;
            if (a[sortField] > b[sortField]) return sortAsc ? 1 : -1;
            return 0;
          });
        }

        if (limitCount) {
          filtered = filtered.slice(0, limitCount);
        }

        // Mock join relationships (e.g. profiles(full_name))
        filtered = filtered.map(row => {
          if (table === 'sos_events') {
            const profiles = getMockData('profiles');
            row.profiles = profiles.find(p => p.id === row.user_id) || null;
          }
          return row;
        });

        return filtered;
      },
      // Allows standard async-await syntax
      then: function(onFulfilled, onRejected) {
        return chain.execute().then(data => onFulfilled({ data, error: null }), onRejected);
      }
    };

    return chain;
  };

  supabase = {
    auth: {
      signUp: async ({ email, password, options }) => {
        const profiles = getMockData('profiles');
        const emailPrefix = email.split('@')[0];
        const newUserId = `usr-${emailPrefix}-${Date.now()}`;
        
        const metadata = options?.options?.data || {};
        const newProfile = {
          id: newUserId,
          full_name: metadata.full_name || emailPrefix,
          phone: metadata.phone || '',
          role: metadata.role || 'user',
          created_at: new Date().toISOString()
        };

        setMockData('profiles', [...profiles, newProfile]);

        const session = {
          access_token: `mock-token-${newUserId}`,
          user: {
            id: newUserId,
            email,
            user_metadata: metadata
          }
        };

        localStorage.setItem('wsa_session', JSON.stringify(session));
        window.dispatchEvent(new Event('mock_auth_change'));

        return { data: { user: session.user, session }, error: null };
      },
      signInWithPassword: async ({ email, password }) => {
        const profiles = getMockData('profiles');
        // Find profile by name match or use mock user
        const emailPrefix = email.split('@')[0];
        let profile = profiles.find(p => p.full_name.toLowerCase().includes(emailPrefix.toLowerCase()) || p.id === `usr-${emailPrefix}`);
        
        if (!profile) {
          // Check role overrides
          let role = 'user';
          if (email.includes('admin')) role = 'admin';
          else if (email.includes('police')) role = 'police';
          else if (email.includes('tc') || email.includes('contact')) role = 'trusted_contact';

          profile = {
            id: `usr-${emailPrefix}`,
            full_name: emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1),
            phone: '+1 555-000-0000',
            role: role,
            created_at: new Date().toISOString()
          };
          setMockData('profiles', [...profiles, profile]);
        }

        const session = {
          access_token: `mock-token-${profile.id}`,
          user: {
            id: profile.id,
            email,
            user_metadata: {
              full_name: profile.full_name,
              phone: profile.phone,
              role: profile.role
            }
          }
        };

        localStorage.setItem('wsa_session', JSON.stringify(session));
        window.dispatchEvent(new Event('mock_auth_change'));

        return { data: { user: session.user, session }, error: null };
      },
      signOut: async () => {
        localStorage.removeItem('wsa_session');
        window.dispatchEvent(new Event('mock_auth_change'));
        return { error: null };
      },
      getSession: async () => {
        const sessionStr = localStorage.getItem('wsa_session');
        return { data: { session: sessionStr ? JSON.parse(sessionStr) : null }, error: null };
      },
      getUser: async () => {
        const sessionStr = localStorage.getItem('wsa_session');
        if (!sessionStr) return { data: { user: null }, error: new Error('No user session') };
        return { data: { user: JSON.parse(sessionStr).user }, error: null };
      },
      onAuthStateChange: (callback) => {
        const handleAuthChange = async () => {
          const sessionStr = localStorage.getItem('wsa_session');
          const session = sessionStr ? JSON.parse(sessionStr) : null;
          callback(session ? 'SIGNED_IN' : 'SIGNED_OUT', session);
        };

        window.addEventListener('mock_auth_change', handleAuthChange);

        // Run immediately
        handleAuthChange();

        return {
          data: {
            subscription: {
              unsubscribe: () => {
                window.removeEventListener('mock_auth_change', handleAuthChange);
              }
            }
          }
        };
      }
    },
    from: (table) => buildQueryChain(table),
    // Mock Realtime Channels
    channel: (channelName) => {
      let subscribers = {};
      const realtimeListener = (e) => {
        const { table, action, data } = e.detail;
        if (subscribers[table]) {
          subscribers[table]({ new: data, eventType: action.toUpperCase() });
        }
      };

      const channelObj = {
        on: (type, options, callback) => {
          const table = options.table || '*';
          subscribers[table] = callback;
          window.addEventListener('mock_realtime_db', realtimeListener);
          return channelObj;
        },
        subscribe: () => {
          console.log(`📡 Mock Realtime Channel Subscribed: ${channelName}`);
          return {
            unsubscribe: () => {
              window.removeEventListener('mock_realtime_db', realtimeListener);
              console.log(`🔌 Mock Realtime Channel Unsubscribed: ${channelName}`);
            }
          };
        }
      };
      return channelObj;
    }
  };
}

export { supabase };
export default supabase;
