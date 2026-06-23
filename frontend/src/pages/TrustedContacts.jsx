import React, { useEffect, useState } from 'react';
import { Plus, Users, Trash2, Mail, Phone, User, AlertCircle, Edit, Save, X } from 'lucide-react';
import supabase from '../supabaseClient';

export default function TrustedContacts() {
  const [contacts, setContacts] = useState([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifySms, setNotifySms] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNotifySms, setEditNotifySms] = useState(true);
  
  const [userId, setUserId] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchContacts = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      setUserId(session.user.id);

      const { data, error: contactsError } = await supabase
        .from('trusted_contacts')
        .select('*')
        .eq('user_id', session.user.id);

      if (active) {
        if (contactsError) setError(contactsError.message);
        else setContacts(data || []);
        setLoading(false);
      }
    };

    fetchContacts();

    return () => { active = false; };
  }, []);

  const handleAddContact = async (e) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !phone.trim()) {
      setError('Name and Phone number are required fields.');
      return;
    }

    try {
      const { data, error: addError } = await supabase
        .from('trusted_contacts')
        .insert({
          user_id: userId,
          name,
          phone,
          email,
          notify_sms: notifySms
        })
        .select();

      if (addError) throw addError;

      if (data && data.length > 0) {
        setContacts([...contacts, data[0]]);
        setName('');
        setPhone('');
        setEmail('');
        setNotifySms(true);
      }
    } catch (err) {
      setError(err.message || 'Failed to add contact');
    }
  };

  const handleDeleteContact = async (id) => {
    setError(null);
    try {
      const { error: delError } = await supabase
        .from('trusted_contacts')
        .delete()
        .eq('id', id);

      if (delError) throw delError;

      setContacts(contacts.filter(c => c.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete contact');
    }
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditPhone(c.phone);
    setEditEmail(c.email || '');
    setEditNotifySms(c.notify_sms);
  };

  const handleUpdateContact = async (id) => {
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from('trusted_contacts')
        .update({
          name: editName,
          phone: editPhone,
          email: editEmail,
          notify_sms: editNotifySms
        })
        .eq('id', id);

      if (updateError) throw updateError;

      setContacts(contacts.map(c => c.id === id ? { ...c, name: editName, phone: editPhone, email: editEmail, notify_sms: editNotifySms } : c));
      setEditingId(null);
    } catch (err) {
      setError(err.message || 'Failed to update contact');
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      
      {/* Header banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Trusted Contacts</h1>
          <p className="text-xs text-text-secondary mt-1">
            Configure circle of safety contacts to notify in emergency events
          </p>
        </div>
        <Users className="w-8 h-8 text-accent-primary" />
      </div>

      {error && (
        <div className="p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
          <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Forms & List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        
        {/* Form Panel: Add Contact */}
        <div className="safety-card flex flex-col gap-4 md:col-span-1">
          <h2 className="font-bold text-text-primary text-base flex items-center gap-2">
            <Plus className="w-5 h-5 text-accent-primary" /> Add New Contact
          </h2>
          
          <form onSubmit={handleAddContact} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="text"
                  required
                  placeholder="Contact full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="tel"
                  required
                  placeholder="SMS broadcast number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Email Address (Optional)</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 py-1">
              <input
                type="checkbox"
                id="notify_sms_cb"
                checked={notifySms}
                onChange={(e) => setNotifySms(e.target.checked)}
                className="w-4 h-4 accent-accent-primary bg-bg-secondary border-border-purple rounded focus:ring-0"
              />
              <label htmlFor="notify_sms_cb" className="text-xs text-text-primary select-none cursor-pointer">
                Notify via Twilio SMS Alert
              </label>
            </div>

            <button
              type="submit"
              className="safety-btn-primary w-full py-2.5 text-xs font-bold mt-2"
            >
              Save Contact
            </button>
          </form>
        </div>

        {/* List Panel: Current Contacts */}
        <div className="safety-card flex flex-col gap-4 md:col-span-2 min-h-[300px]">
          <h2 className="font-bold text-text-primary text-base">Current Circle of Trust</h2>
          
          {loading ? (
            <p className="text-xs text-text-secondary">Loading contacts list...</p>
          ) : contacts.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 py-12 text-center text-text-secondary">
              <Users className="w-12 h-12 text-border-purple mb-3" />
              <p className="text-sm font-semibold">No contacts registered yet</p>
              <p className="text-xs mt-1 max-w-xs leading-relaxed">
                Add family or friends to ensure they receive alerts in emergency events.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {contacts.map((c) => {
                const isEditing = editingId === c.id;
                return (
                  <div 
                    key={c.id}
                    className="p-4 bg-bg-secondary border border-border-purple rounded-xl flex flex-col gap-3 justify-between"
                  >
                    {isEditing ? (
                      // Edit State
                      <div className="flex flex-col gap-2.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="safety-input w-full text-xs py-1.5 px-3"
                          placeholder="Name"
                        />
                        <input
                          type="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="safety-input w-full text-xs py-1.5 px-3"
                          placeholder="Phone"
                        />
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="safety-input w-full text-xs py-1.5 px-3"
                          placeholder="Email"
                        />
                        <label className="flex items-center gap-2 text-[11px] text-text-primary select-none mt-1">
                          <input
                            type="checkbox"
                            checked={editNotifySms}
                            onChange={(e) => setEditNotifySms(e.target.checked)}
                            className="accent-accent-primary"
                          />
                          <span>Twilio SMS alert active</span>
                        </label>
                      </div>
                    ) : (
                      // Display State
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-start justify-between gap-2 border-b border-border-purple/50 pb-1.5">
                          <span className="font-bold text-text-primary text-sm truncate">{c.name}</span>
                          {c.notify_sms ? (
                            <span className="bg-safe/10 text-safe border border-safe/25 text-[9px] uppercase px-1.5 py-0.5 rounded font-mono font-bold">SMS Active</span>
                          ) : (
                            <span className="bg-bg-card text-text-secondary border border-border-purple text-[9px] uppercase px-1.5 py-0.5 rounded font-mono">Muted</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-text-secondary font-mono mt-1">
                          <Phone className="w-3.5 h-3.5 text-accent-bright" />
                          <span>{c.phone}</span>
                        </div>
                        {c.email && (
                          <div className="flex items-center gap-2 text-xs text-text-secondary truncate">
                            <Mail className="w-3.5 h-3.5 text-accent-bright" />
                            <span className="truncate">{c.email}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 border-t border-border-purple/30 pt-2.5">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 bg-bg-card hover:bg-opacity-80 border border-border-purple text-text-secondary rounded-lg"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleUpdateContact(c.id)}
                            className="p-1.5 bg-safe/20 hover:bg-safe/30 text-safe border border-safe/20 rounded-lg"
                            title="Save Updates"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEdit(c)}
                            className="p-1.5 bg-bg-card hover:bg-opacity-80 border border-border-purple text-text-secondary hover:text-text-primary rounded-lg"
                            title="Edit Contact"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteContact(c.id)}
                            className="p-1.5 bg-sos/10 hover:bg-sos/20 text-sos border border-sos/15 rounded-lg"
                            title="Remove Contact"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
