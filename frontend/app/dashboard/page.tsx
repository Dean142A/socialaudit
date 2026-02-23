'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { FileText, ChevronRight } from 'lucide-react';

type Audit = {
  id: string;
  platform: string;
  profileUrl: string;
  status: string;
  createdAt: string;
  _count?: { screenshots: number; reports: number };
};

export default function DashboardPage() {
  const [audits, setAudits] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    api<Audit[]>('/api/audits')
      .then(setAudits)
      .catch(() => setAudits([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-800">Audits</h1>
      <p className="mt-1 text-slate-600">View and manage your social media audits.</p>

      {loading ? (
        <div className="mt-8 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
        </div>
      ) : audits.length === 0 ? (
        <div className="card mt-8 text-center">
          <FileText className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-2 text-slate-600">No audits yet</p>
          <Link href="/dashboard/audits/new" className="btn-primary mt-4 inline-flex">
            Create your first audit
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {audits.map((audit) => (
            <li key={audit.id}>
              <Link
                href={`/dashboard/audits/${audit.id}`}
                className="card flex items-center justify-between transition hover:border-slate-300"
              >
                <div>
                  <p className="font-medium text-slate-800 capitalize">{audit.platform}</p>
                  <p className="text-sm text-slate-500 truncate max-w-md">{audit.profileUrl}</p>
                  <div className="mt-1 flex gap-3 text-xs text-slate-400">
                    <span
                      className={
                        audit.status === 'completed'
                          ? 'text-green-600'
                          : audit.status === 'failed'
                          ? 'text-red-600'
                          : audit.status === 'processing'
                          ? 'text-amber-600'
                          : ''
                      }
                    >
                      {audit.status}
                    </span>
                    {audit._count && (
                      <>
                        <span>{audit._count.screenshots} screenshots</span>
                        <span>{audit._count.reports} reports</span>
                      </>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
