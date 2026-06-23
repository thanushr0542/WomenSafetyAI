import React, { useEffect, useState } from 'react';
import { Users, UserPlus, ShieldAlert, Award, AlertCircle } from 'lucide-react';
import supabase from '../supabaseClient';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error: fetchErr } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchErr) setError(fetchErr.message);
    else setUsers(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    setError(null);
    setSuccess(null);

    try {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);

      if (updateErr) throw updateErr;

      setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));
      setSuccess(`User role provisioned to "${newRole}" successfully.`);
      setTimeout(() => setSuccess(null), 3000);

    } catch (err) {
      setError(err.message || 'Failed to update user role');
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'admin':
        return <span className="bg-blue-600/10 text-blue-400 border border-blue-500/25 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">Admin</span>;
      case 'police':
        return <span className="bg-teal-500/10 text-teal-400 border border-teal-500/25 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">Police</span>;
      case 'trusted_contact':
        return <span className="bg-green-500/10 text-green-400 border border-green-500/25 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">Trusted</span>;
      default:
        return <span className="bg-purple-600/10 text-purple-400 border border-purple-500/25 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">User</span>;
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      
      {/* Header Banner */}
      <div className="safety-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">User Security Database</h1>
          <p className="text-xs text-text-secondary mt-1">
            Administer account authorization access roles and provision security policies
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

      {success && (
        <div className="p-4 bg-safe/10 border border-safe/20 rounded-xl flex items-center gap-2.5 text-sm text-safe font-semibold">
          {success}
        </div>
      )}

      {/* Database Listing Table */}
      <div className="safety-card flex flex-col gap-4">
        <h2 className="font-bold text-text-primary text-base">Registered Account Matrix</h2>

        {loading ? (
          <p className="text-xs text-text-secondary">Loading account matrix...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-text-secondary py-4 text-center">No user accounts found.</p>
        ) : (
          <div className="overflow-x-auto border border-border-purple rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-bg-secondary border-b border-border-purple text-text-secondary font-semibold uppercase tracking-wider">
                  <th className="p-4">User Details</th>
                  <th className="p-4">Phone Number</th>
                  <th className="p-4">Role Status</th>
                  <th className="p-4">Join Date</th>
                  <th className="p-4 text-right">Access Provisioning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-purple/50">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-bg-secondary/40 transition-all">
                    <td className="p-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-text-primary text-sm">{u.full_name}</span>
                        <span className="text-[10px] text-text-secondary font-mono truncate max-w-[150px]">{u.id}</span>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-text-secondary">{u.phone || 'N/A'}</td>
                    <td className="p-4">{getRoleBadge(u.role)}</td>
                    <td className="p-4 text-text-secondary font-mono">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="safety-input py-1 px-3 text-xs bg-bg-secondary border-border-purple/70"
                      >
                        <option value="user">👩 Standard User</option>
                        <option value="admin">⚙️ Admin Access</option>
                        <option value="police">👮 Police Officer</option>
                        <option value="trusted_contact">🟢 Trusted Contact</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
