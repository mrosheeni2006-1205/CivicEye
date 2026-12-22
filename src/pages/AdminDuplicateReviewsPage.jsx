import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Clock3,
  ImageOff,
  Loader2,
  MapPin,
  RefreshCw,
  X
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FILTERS = [
  { value: 'pending', label: 'Needs review' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'rejected', label: 'Not duplicates' },
  { value: 'all', label: 'All matches' }
];

const formatDate = (value) => {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
};

const ComparisonColumn = ({ heading, complaint }) => (
  <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
      <h3 className="text-xs font-bold uppercase tracking-wide text-navy-900">{heading}</h3>
      <span className="font-mono text-xs font-bold text-slate-600">{complaint?.id || 'Unavailable'}</span>
    </div>
    {complaint ? (
      <div className="space-y-4 p-4">
        {complaint.imageUrl ? (
          <img
            src={complaint.imageUrl}
            alt={`Evidence for ${complaint.id}`}
            className="h-48 w-full rounded-xl border border-slate-100 bg-slate-100 object-cover"
          />
        ) : (
          <div className="flex h-48 items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm text-slate-500">
            <ImageOff className="h-4 w-4" />
            No evidence image
          </div>
        )}
        <div>
          <h4 className="text-sm font-bold text-slate-900">{complaint.title}</h4>
          <p className="mt-1 text-xs font-semibold text-teal-700">{complaint.category}</p>
        </div>
        <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
          {complaint.description}
        </p>
        <div className="flex items-start gap-2 text-xs text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-teal-600" />
          <div>
            <p>{complaint.location || 'Location unavailable'}</p>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              {Number(complaint.latitude).toFixed(6)}, {Number(complaint.longitude).toFixed(6)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
          <div>
            <p className="text-slate-400">Reported</p>
            <p className="mt-1 font-semibold text-slate-700">{formatDate(complaint.reportedDate)}</p>
          </div>
          <div>
            <p className="text-slate-400">Status</p>
            <p className="mt-1 font-semibold text-slate-700">{complaint.status || 'Unknown'}</p>
          </div>
          <div>
            <p className="text-slate-400">Reporter</p>
            <p className="mt-1 font-semibold text-slate-700">{complaint.reporter?.name || 'Citizen'}</p>
          </div>
        </div>
      </div>
    ) : (
      <p className="p-4 text-sm text-slate-500">The linked complaint could not be found.</p>
    )}
  </section>
);

export const AdminDuplicateReviewsPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('pending');
  const [flags, setFlags] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reviewingId, setReviewingId] = useState('');

  const loadFlags = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await apiRequest(`/admin/duplicate-flags?status=${filter}`);
      setFlags(result.flags || []);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (user?.role === 'admin') loadFlags();
  }, [loadFlags, user]);

  const reviewFlag = async (flag, decision) => {
    setReviewingId(flag.id);
    try {
      const result = await apiRequest(`/admin/duplicate-flags/${encodeURIComponent(flag.id)}`, {
        method: 'PATCH',
        body: { decision, note: notes[flag.id] || '' }
      });
      setFlags((previous) => filter === 'pending'
        ? previous.filter((item) => item.id !== flag.id)
        : previous.map((item) => item.id === flag.id ? result.flag : item)
      );
      setNotes((previous) => {
        const next = { ...previous };
        delete next[flag.id];
        return next;
      });
      showToast(
        decision === 'confirmed' ? 'Duplicate match confirmed.' : 'Match marked as a separate issue.',
        'success'
      );
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setReviewingId('');
    }
  };

  if (user?.role !== 'admin') return <Navigate to="/dashboard" replace />;

  return (
    <div className="space-y-6">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-subtle sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              Municipal review queue
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-navy-950">Duplicate complaint review</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Compare nearby reports and record whether they describe the same civic issue.
              Reports remain available regardless of your decision.
            </p>
          </div>
          <button
            type="button"
            onClick={loadFlags}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Duplicate review status filter">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === item.value
                ? 'border-navy-900 bg-navy-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={loadFlags} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          Loading review queue…
        </div>
      ) : !loadError && flags.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Check className="mx-auto h-8 w-8 text-teal-600" />
          <h2 className="mt-3 text-base font-bold text-navy-950">No matches in this view</h2>
          <p className="mt-1 text-sm text-slate-500">New possible duplicates will appear here for review.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {flags.map((flag) => {
            const latestReview = flag.reviewHistory?.[flag.reviewHistory.length - 1];
            const pending = flag.status === 'pending';
            return (
              <article key={flag.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-subtle">
                <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-navy-900">{flag.complaintId}</span>
                    <span className="text-slate-300">↔</span>
                    <span className="font-mono text-xs font-bold text-navy-900">{flag.matchedComplaintId}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      pending ? 'bg-amber-100 text-amber-800' :
                        flag.status === 'confirmed' ? 'bg-teal-100 text-teal-800' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {pending ? 'Pending review' : flag.status === 'confirmed' ? 'Confirmed duplicate' : 'Not a duplicate'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>{flag.distanceMeters} m apart</span>
                    <span>{Math.round(flag.descriptionSimilarity * 100)}% description similarity</span>
                    <span>{flag.category}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2 lg:p-6">
                  <ComparisonColumn heading="New complaint" complaint={flag.complaint} />
                  <ComparisonColumn heading="Possible match" complaint={flag.matchedComplaint} />
                </div>

                <div className="mx-4 mb-4 rounded-xl border border-cyan-100 bg-cyan-50/60 p-3 text-xs leading-relaxed text-navy-900 sm:mx-6 sm:mb-6">
                  <p className="font-bold">Why this was flagged</p>
                  <p className="mt-1">{flag.reason}</p>
                </div>

                {pending ? (
                  <div className="border-t border-slate-100 bg-slate-50/60 p-4 sm:px-6">
                    <label className="block text-xs font-semibold text-slate-700" htmlFor={`review-note-${flag.id}`}>
                      Review note <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <textarea
                      id={`review-note-${flag.id}`}
                      rows={2}
                      maxLength={1000}
                      value={notes[flag.id] || ''}
                      onChange={(event) => setNotes((previous) => ({
                        ...previous,
                        [flag.id]: event.target.value
                      }))}
                      placeholder="Add context for the decision"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                    <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        disabled={reviewingId === flag.id}
                        onClick={() => reviewFlag(flag, 'rejected')}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                      >
                        <X className="h-3.5 w-3.5" />
                        Not a duplicate
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === flag.id}
                        onClick={() => reviewFlag(flag, 'confirmed')}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60"
                      >
                        {reviewingId === flag.id
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Check className="h-3.5 w-3.5" />}
                        Confirm duplicate
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:px-6">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <Clock3 className="h-3.5 w-3.5" />
                      Reviewed {formatDate(latestReview?.reviewedAt)} by {latestReview?.reviewedBy?.name || 'Administrator'}
                    </p>
                    {latestReview?.note && <p className="mt-1">{latestReview.note}</p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
