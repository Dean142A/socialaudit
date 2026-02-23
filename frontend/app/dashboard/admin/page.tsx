'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { UserPlus, Trash2 } from 'lucide-react';

type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

export default function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'TEAM' | 'ADMIN'>('TEAM');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<User[]>('/api/users')
      .then(setUsers)
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitLoading(true);
    try {
      await api('/api/users', {
        method: 'POST',
        body: { email, name, password, role },
      });
      setEmail('');
      setName('');
      setPassword('');
      setUsers(await api('/api/users'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add user');
    } finally {
      setSubmitLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Remove this user?')) return;
    try {
      await api(`/api/users/${id}`, { method: 'DELETE' });
      setUsers(await api('/api/users'));
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-800">Admin – Users</h1>
      <p className="mt-1 text-slate-600">Manage team members (max ~10).</p>

      <div className="card mt-6 max-w-xl">
        <h2 className="text-sm font-medium text-slate-800">Add user</h2>
        <form onSubmit={handleAddUser} className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <label className="block text-xs text-slate-500">Email</label>
            <input
              type="email"
              className="input mt-0.5"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="min-w-[140px] flex-1">
            <label className="block text-xs text-slate-500">Name</label>
            <input
              type="text"
              className="input mt-0.5"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="min-w-[120px]">
            <label className="block text-xs text-slate-500">Password</label>
            <input
              type="password"
              className="input mt-0.5"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500">Role</label>
            <select className="input mt-0.5" value={role} onChange={(e) => setRole(e.target.value as 'TEAM' | 'ADMIN')}>
              <option value="TEAM">Team</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn-primary inline-flex items-center gap-1" disabled={submitLoading}>
            <UserPlus className="h-4 w-4" />
            Add
          </button>
        </form>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>

      {loading ? (
        <div className="mt-6 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
        </div>
      ) : (
        <div className="card mt-6">
          <h2 className="text-sm font-medium text-slate-800">Users</h2>
          <ul className="mt-3 divide-y divide-slate-200">
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-800">{u.name}</p>
                  <p className="text-sm text-slate-500">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{u.role}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(u.id)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Remove user"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
