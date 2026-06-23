import React, { useEffect, useState } from 'react';
import { User, Phone, ShieldCheck, Mail, Lock, AlertCircle, Save, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import supabase from '../supabaseClient';

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      setEmail(session.user.email);

      const { data, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (active) {
        if (profileErr) setError(profileErr.message);
        else if (data) {
          setProfile(data);
          setFullName(data.full_name);
          setPhone(data.phone || '');
        }
        setLoading(false);
      }
    };

    fetchProfile();

    return () => { active = false; };
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          phone: phone
        })
        .eq('id', session.user.id);

      if (updateErr) throw updateErr;

      setProfile({ ...profile, full_name: fullName, phone });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);

    } catch (err) {
      setError(err.message || 'Failed to update profile');
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setError(null);
    setPwdSuccess(false);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      const { error: pwdErr } = await supabase.auth.updateUser({
        password: password
      });

      if (pwdErr) throw pwdErr;

      setPassword('');
      setConfirmPassword('');
      setPwdSuccess(true);
      setTimeout(() => setPwdSuccess(false), 3000);

    } catch (err) {
      setError(err.message || 'Failed to update password');
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'admin':
        return <span className="bg-blue-600/25 border border-blue-500/30 text-blue-400 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">Admin</span>;
      case 'police':
        return <span className="bg-teal-500/25 border border-teal-500/30 text-teal-400 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">Police Officer</span>;
      case 'trusted_contact':
        return <span className="bg-green-500/25 border border-green-500/30 text-green-400 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">Trusted Contact</span>;
      default:
        return <span className="bg-purple-600/25 border border-purple-500/30 text-purple-400 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">Standard User</span>;
    }
  };

  if (loading) {
    return <div className="text-sm text-text-secondary text-center py-12">Loading profile details...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Profile settings</h1>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-text-secondary">Account Role:</span>
            {getRoleBadge(profile?.role)}
          </div>
        </div>
        <User className="w-8 h-8 text-accent-primary" />
      </div>

      {error && (
        <div className="p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
          <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-center gap-2.5 text-sm text-safe font-semibold">
          <CheckCircle2 className="w-5 h-5" /> Profile settings successfully updated!
        </div>
      )}

      {pwdSuccess && (
        <div className="p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-center gap-2.5 text-sm text-safe font-semibold">
          <CheckCircle2 className="w-5 h-5" /> Password changed successfully!
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        
        {/* Form Panel: Edit details */}
        <div className="safety-card flex flex-col gap-4">
          <h2 className="font-bold text-text-primary text-base flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent-primary" /> Edit Account Info
          </h2>

          <form onSubmit={handleUpdateProfile} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="safety-input w-full text-xs font-medium"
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
                  placeholder="+1 555-000-0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="safety-input w-full text-xs font-medium"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Email Address (Read-Only)</label>
              <div className="relative opacity-65">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type="email"
                  disabled
                  value={email}
                  className="safety-input w-full text-xs cursor-not-allowed bg-bg-primary/50"
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="safety-btn-primary w-full py-2.5 text-xs font-bold mt-2"
            >
              <Save className="w-4 h-4" /> Save Profile Info
            </button>
          </form>
        </div>

        {/* Form Panel: Change password */}
        <div className="safety-card flex flex-col gap-4">
          <h2 className="font-bold text-text-primary text-base flex items-center gap-2">
            <Lock className="w-5 h-5 text-accent-primary" /> Update Password
          </h2>

          <form onSubmit={handleUpdatePassword} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem', paddingRight: '2.25rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary focus:outline-none transition-all"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-secondary uppercase">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  placeholder="Re-type new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="safety-input w-full text-xs"
                  style={{ paddingLeft: '2.5rem', paddingRight: '2.25rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary focus:outline-none transition-all"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="safety-btn-primary w-full py-2.5 text-xs font-bold mt-2"
            >
              Change Password
            </button>
          </form>
        </div>

      </div>

    </div>
  );
}
