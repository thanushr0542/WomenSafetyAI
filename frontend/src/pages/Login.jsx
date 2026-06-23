import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Mail, Lock, AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import supabase from '../supabaseClient';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (loginError) throw loginError;

      // Role-aware redirect
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      const role = profile ? profile.role : 'user';
      redirectByRole(role);

    } catch (err) {
      console.error(err);
      setError(err.message || 'Invalid email or password');
      setLoading(false);
    }
  };

  const redirectByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'police') navigate('/police');
    else if (role === 'trusted_contact') navigate('/tc-dashboard');
    else navigate('/dashboard');
  };


  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-bg-card border border-border-purple rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        {/* Decorative ambient background glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-accent-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-accent-primary/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col items-center mb-8 relative">
          <div className="w-14 h-14 bg-accent-primary/15 border border-accent-primary/30 rounded-2xl flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-accent-primary fill-accent-primary/10" />
          </div>
          <h2 className="text-2xl font-bold font-sans text-text-primary tracking-wide">Welcome Back</h2>
          <p className="text-text-secondary text-sm text-center mt-1">
            Access your secure safety dashboard
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
            <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5 relative">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider pl-1">
              Email Address
            </label>
            <div className="relative animate-none">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary pointer-events-none" />
              <input
                type="email"
                required
                placeholder="name@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="safety-input w-full"
                style={{ paddingLeft: '2.75rem' }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider pl-1">
              Password
            </label>
            <div className="relative animate-none">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="safety-input w-full"
                style={{ paddingLeft: '2.75rem', paddingRight: '2.5rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary focus:outline-none transition-all"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="safety-btn-primary w-full py-3 text-base flex justify-center items-center mt-8 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
            {!loading && <ArrowRight className="w-5 h-5" />}
          </button>
        </form>

        <p className="text-center text-sm text-text-secondary mt-6 relative">
          New to the platform?{' '}
          <Link to="/register" className="text-accent-bright font-semibold hover:underline">
            Create an account
          </Link>
        </p>

      </div>
    </div>
  );
}
