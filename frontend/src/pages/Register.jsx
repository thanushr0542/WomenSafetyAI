import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, User, Phone, Mail, Lock, AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import supabase from '../supabaseClient';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // 1. Sign up user in Supabase auth
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone: phone,
            role: 'user'
          }
        }
      });

      if (signUpError) throw signUpError;

      // In real mode, a trigger handles insert. In mock mode, signUp automatically syncs profile.
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2500);

    } catch (err) {
      console.error(err);
      setError(err.message || 'Registration failed');
      setLoading(false);
    }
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
          <h2 className="text-2xl font-bold font-sans text-text-primary tracking-wide">Create Account</h2>
          <p className="text-text-secondary text-sm text-center mt-1">
            Register to set up your safety dashboard
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-sos/10 border border-sos/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
            <AlertCircle className="w-5 h-5 text-sos shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-start gap-3 text-sm text-text-primary">
            <div className="w-5 h-5 bg-safe rounded-full flex items-center justify-center text-black font-bold shrink-0 mt-0.5">✓</div>
            <div>
              <p className="font-semibold text-safe">Registration Successful!</p>
              <p className="text-xs text-text-secondary mt-1">Redirecting you to the sign-in page...</p>
            </div>
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-5 relative">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider pl-1">
              Full Name
            </label>
            <div className="relative animate-none">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary pointer-events-none" />
              <input
                type="text"
                required
                placeholder="Jane Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="safety-input w-full"
                style={{ paddingLeft: '2.75rem' }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider pl-1">
              Phone Number
            </label>
            <div className="relative animate-none">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary pointer-events-none" />
              <input
                type="tel"
                required
                placeholder="+1 555-000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="safety-input w-full"
                style={{ paddingLeft: '2.75rem' }}
              />
            </div>
          </div>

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
                placeholder="Minimum 6 characters"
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
            disabled={loading || success}
            className="safety-btn-primary w-full py-3 text-base flex justify-center items-center mt-8 disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
            {!loading && <ArrowRight className="w-5 h-5" />}
          </button>
        </form>

        <p className="text-center text-sm text-text-secondary mt-6 relative">
          Already registered?{' '}
          <Link to="/login" className="text-accent-bright font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
