'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, apiUpload } from '@/lib/api';
import { ArrowLeft } from 'lucide-react';

const PLATFORMS = ['instagram', 'facebook', 'twitter', 'linkedin', 'tiktok'] as const;

export default function NewAuditPage() {
  const router = useRouter();
  const [platform, setPlatform] = useState<string>('instagram');
  const [profileUrl, setProfileUrl] = useState('');
  const [accountType, setAccountType] = useState('');
  const [notes, setNotes] = useState('');
  const [followers, setFollowers] = useState('');
  const [engagementRate, setEngagementRate] = useState('');
  const [impressions, setImpressions] = useState('');
  const [reach, setReach] = useState('');
  const [postFrequency, setPostFrequency] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const audit = await api<{ id: string }>('/api/audits', {
        method: 'POST',
        body: {
          platform,
          profileUrl,
          accountType: accountType || undefined,
          notes: notes || undefined,
        },
      });

      const metrics: Record<string, number> = {};
      if (followers) metrics.followers = parseInt(followers, 10);
      if (engagementRate) metrics.engagementRate = parseFloat(engagementRate);
      if (impressions) metrics.impressions = parseInt(impressions, 10);
      if (reach) metrics.reach = parseInt(reach, 10);
      if (postFrequency) metrics.postFrequency = parseFloat(postFrequency);
      if (Object.keys(metrics).length > 0) {
        await api(`/api/audits/${audit.id}/metrics`, {
          method: 'POST',
          body: metrics,
        });
      }

      for (let i = 0; i < files.length; i++) {
        const form = new FormData();
        form.append('file', files[i]);
        form.append('auditId', audit.id);
        form.append('orderIdx', String(i));
        await apiUpload('/api/upload/screenshot', form);
      }

      router.push(`/dashboard/audits/${audit.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create audit');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>
      <h1 className="text-2xl font-semibold text-slate-800">New Audit</h1>
      <p className="mt-1 text-slate-600">Add account details and metrics.</p>

      <form onSubmit={handleSubmit} className="card mt-6 max-w-2xl space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700">Platform</label>
          <select
            className="input mt-1"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            required
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Profile URL</label>
          <input
            type="url"
            className="input mt-1"
            value={profileUrl}
            onChange={(e) => setProfileUrl(e.target.value)}
            placeholder="https://..."
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Account type (optional)</label>
          <input
            type="text"
            className="input mt-1"
            value={accountType}
            onChange={(e) => setAccountType(e.target.value)}
            placeholder="Business / Creator / Personal"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Notes (optional)</label>
          <textarea
            className="input mt-1 min-h-[80px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="border-t border-slate-200 pt-4">
          <h2 className="text-sm font-medium text-slate-800">Metrics (optional)</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-500">Followers</label>
              <input
                type="number"
                className="input mt-0.5"
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500">Engagement rate %</label>
              <input
                type="number"
                step="0.1"
                className="input mt-0.5"
                value={engagementRate}
                onChange={(e) => setEngagementRate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500">Impressions</label>
              <input
                type="number"
                className="input mt-0.5"
                value={impressions}
                onChange={(e) => setImpressions(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500">Reach</label>
              <input
                type="number"
                className="input mt-0.5"
                value={reach}
                onChange={(e) => setReach(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500">Post frequency (per week)</label>
              <input
                type="number"
                step="0.5"
                className="input mt-0.5"
                value={postFrequency}
                onChange={(e) => setPostFrequency(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <label className="block text-sm font-medium text-slate-700">Screenshots (optional, max 10)</label>
          <input
            type="file"
            accept="image/*"
            multiple
            className="input mt-1"
            onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 10))}
          />
          {files.length > 0 && (
            <p className="mt-1 text-xs text-slate-500">{files.length} file(s) selected</p>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Creating…' : 'Create audit'}
          </button>
          <Link href="/dashboard" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
