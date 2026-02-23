'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, apiDownload } from '@/lib/api';
import { ArrowLeft, Download, Send, Loader2 } from 'lucide-react';
import { AuditCharts } from '@/components/AuditCharts';

type Audit = {
  id: string;
  platform: string;
  profileUrl: string;
  status: string;
  metrics: { followers: number | null; engagementRate: number | null; impressions: number | null; reach: number | null; postFrequency: number | null } | null;
  reports: { id: string; type: string; contentJson: Record<string, unknown> }[];
  comments: { id: string; body: string; createdAt: string; user: { name: string; email: string } }[];
};

export default function AuditDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [audit, setAudit] = useState<Audit | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [comment, setComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [contentPlanDays, setContentPlanDays] = useState<7 | 14 | 30 | 90>(7);
  const [adminOverrideOpen, setAdminOverrideOpen] = useState(false);
  const [overrideSaving, setOverrideSaving] = useState(false);
  const isAdmin = typeof window !== 'undefined' && localStorage.getItem('role') === 'ADMIN';

  function fetchAudit() {
    api<Audit>(`/api/audits/${id}`)
      .then(setAudit)
      .catch(() => router.push('/dashboard'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchAudit();
  }, [id]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      await api(`/api/audits/${id}/generate`, {
        method: 'POST',
        body: { contentPlanDays },
      });
      setTimeout(fetchAudit, 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload(reportId: string, format: 'pdf' | 'excel' | 'docx') {
    try {
      const blob = await apiDownload(`/api/reports/${reportId}/download`, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setCommentLoading(true);
    try {
      await api('/api/comments', {
        method: 'POST',
        body: { auditId: id, body: comment.trim() },
      });
      setComment('');
      fetchAudit();
    } finally {
      setCommentLoading(false);
    }
  }

  async function handleAdminOverride(e: React.FormEvent, reportId: string) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const getLines = (name: string) =>
      (form.querySelector(`[name="${name}"]`) as HTMLTextAreaElement)?.value?.trim().split('\n').filter(Boolean) || [];
    setOverrideSaving(true);
    try {
      await api(`/api/reports/${reportId}`, {
        method: 'PATCH',
        body: {
          contentJson: {
            strengths: getLines('override-strengths'),
            weaknesses: getLines('override-weaknesses'),
            recommendations: getLines('override-recommendations'),
            summary: (form.querySelector('[name="override-summary"]') as HTMLTextAreaElement)?.value?.trim() || '',
          },
        },
      });
      setAdminOverrideOpen(false);
      fetchAudit();
    } finally {
      setOverrideSaving(false);
    }
  }

  if (loading || !audit) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
      </div>
    );
  }

  const auditReport = audit.reports.find((r) => r.type === 'audit');
  const contentPlan = audit.reports.find((r) => r.type === 'content_plan');
  const reportData = auditReport?.contentJson as {
    strengths?: string[];
    weaknesses?: string[];
    recommendations?: string[];
    keywords?: string[];
    targetAudience?: string;
    summary?: string;
    charts?: { label: string; value: number }[];
  } | undefined;
  const planData = contentPlan?.contentJson as {
    items?: { day: number; caption: string; hashtags: string[]; format: string }[];
    keywords?: string[];
    targetAudience?: string;
  } | undefined;

  return (
    <div>
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800 capitalize">{audit.platform}</h1>
          <p className="text-slate-500 truncate max-w-md">{audit.profileUrl}</p>
          <span
            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
              audit.status === 'completed'
                ? 'bg-green-100 text-green-800'
                : audit.status === 'failed'
                ? 'bg-red-100 text-red-800'
                : audit.status === 'processing'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {audit.status}
          </span>
        </div>
        {(audit.status === 'draft' || audit.status === 'pending') && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Content plan length:
              <select
                className="rounded border border-slate-300 px-2 py-1 text-sm"
                value={contentPlanDays}
                onChange={(e) => setContentPlanDays(Number(e.target.value) as 7 | 14 | 30 | 90)}
              >
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
              </select>
            </label>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="btn-primary inline-flex items-center gap-2"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                'Generate report'
              )}
            </button>
          </div>
        )}
      </div>

      {audit.metrics && (
        <div className="card mt-6">
          <h2 className="text-sm font-medium text-slate-800">Metrics</h2>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            {audit.metrics.followers != null && <span>Followers: {audit.metrics.followers.toLocaleString()}</span>}
            {audit.metrics.engagementRate != null && <span>Engagement: {audit.metrics.engagementRate}%</span>}
            {audit.metrics.impressions != null && <span>Impressions: {audit.metrics.impressions.toLocaleString()}</span>}
            {audit.metrics.reach != null && <span>Reach: {audit.metrics.reach.toLocaleString()}</span>}
            {audit.metrics.postFrequency != null && <span>Posts/week: {audit.metrics.postFrequency}</span>}
          </div>
        </div>
      )}

      {reportData && (
        <>
          {reportData.charts && reportData.charts.length > 0 && (
            <div className="card mt-6">
              <h2 className="text-sm font-medium text-slate-800">Analytics</h2>
              <div className="mt-4 h-64">
                <AuditCharts data={reportData.charts} />
              </div>
            </div>
          )}
          <div className="card mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-medium text-slate-800">Audit Report</h2>
              {auditReport && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(auditReport.id, 'pdf')}
                    className="btn-secondary inline-flex items-center gap-1 text-sm"
                  >
                    <Download className="h-4 w-4" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(auditReport.id, 'excel')}
                    className="btn-secondary inline-flex items-center gap-1 text-sm"
                  >
                    <Download className="h-4 w-4" />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(auditReport.id, 'docx')}
                    className="btn-secondary inline-flex items-center gap-1 text-sm"
                  >
                    <Download className="h-4 w-4" />
                    DOCX
                  </button>
                </div>
              )}
            </div>
            {reportData.summary && <p className="mt-3 text-slate-600">{reportData.summary}</p>}
            <div className="mt-4 grid gap-6 sm:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-slate-700">Strengths</h3>
                <ul className="mt-1 list-disc pl-4 text-sm text-slate-600">
                  {(reportData.strengths || []).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-medium text-slate-700">Weaknesses</h3>
                <ul className="mt-1 list-disc pl-4 text-sm text-slate-600">
                  {(reportData.weaknesses || []).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-medium text-slate-700">Recommendations</h3>
                <ul className="mt-1 list-disc pl-4 text-sm text-slate-600">
                  {(reportData.recommendations || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
            {(reportData.keywords?.length || reportData.targetAudience) && (
              <div className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-600">
                {reportData.keywords?.length ? (
                  <p>
                    <span className="font-medium text-slate-700">Keywords:</span>{' '}
                    {(reportData.keywords || []).join(', ')}
                  </p>
                ) : null}
                {reportData.targetAudience && (
                  <p className="mt-1">
                    <span className="font-medium text-slate-700">Target audience:</span>{' '}
                    {reportData.targetAudience}
                  </p>
                )}
              </div>
            )}
            {isAdmin && auditReport && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setAdminOverrideOpen(!adminOverrideOpen)}
                  className="text-sm font-medium text-amber-700 hover:text-amber-800"
                >
                  {adminOverrideOpen ? 'Hide override' : 'Override report (Admin)'}
                </button>
                {adminOverrideOpen && (
                  <form
                    onSubmit={(e) => handleAdminOverride(e, auditReport.id)}
                    className="mt-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4"
                  >
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Strengths (one per line)</label>
                      <textarea
                        name="override-strengths"
                        className="input mt-1 min-h-[60px] text-sm"
                        defaultValue={(reportData.strengths || []).join('\n')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Weaknesses (one per line)</label>
                      <textarea
                        name="override-weaknesses"
                        className="input mt-1 min-h-[60px] text-sm"
                        defaultValue={(reportData.weaknesses || []).join('\n')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Recommendations (one per line)</label>
                      <textarea
                        name="override-recommendations"
                        className="input mt-1 min-h-[60px] text-sm"
                        defaultValue={(reportData.recommendations || []).join('\n')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Summary</label>
                      <textarea
                        name="override-summary"
                        className="input mt-1 min-h-[50px] text-sm"
                        defaultValue={reportData.summary || ''}
                      />
                    </div>
                    <button type="submit" className="btn-primary text-sm" disabled={overrideSaving}>
                      {overrideSaving ? 'Saving…' : 'Save override'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {planData?.items && planData.items.length > 0 && (
        <div className="card mt-6">
          <h2 className="text-lg font-medium text-slate-800">Content Plan</h2>
          <p className="mt-1 text-sm text-slate-600">
            {planData.targetAudience && `Target: ${planData.targetAudience}. `}
            {(planData.keywords || []).length ? `Keywords: ${planData.keywords.join(', ')}` : ''}
          </p>
          <div className="mt-4 space-y-4">
            {planData.items.slice(0, 14).map((item, i) => (
              <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <p className="text-xs font-medium text-slate-500">Day {item.day} · {item.format}</p>
                <p className="mt-1 text-sm text-slate-700">{item.caption}</p>
                {item.hashtags?.length ? (
                  <p className="mt-2 text-xs text-blue-600">{item.hashtags.join(' ')}</p>
                ) : null}
              </div>
            ))}
            {planData.items.length > 14 && (
              <p className="text-sm text-slate-500">+ {planData.items.length - 14} more days</p>
            )}
          </div>
        </div>
      )}

      <div className="card mt-6">
        <h2 className="text-lg font-medium text-slate-800">Comments</h2>
        <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
          <input
            type="text"
            className="input flex-1"
            placeholder="Add a comment…"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={commentLoading}>
            {commentLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
        <ul className="mt-4 space-y-3">
          {(audit.comments || []).map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
              <p className="text-sm text-slate-700">{c.body}</p>
              <p className="mt-1 text-xs text-slate-500">
                {c.user.name} · {new Date(c.createdAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
