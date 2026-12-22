import React, { useMemo } from 'react';
import { Modal } from './Modal';
import { BarChart3, Inbox } from 'lucide-react';
import { useComplaints } from '../../context/ComplaintsContext';

export const CivicAnalyticsModal = ({ isOpen, onClose }) => {
  const { complaints } = useComplaints();

  const metrics = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const pending = complaints.filter((c) => c.status === 'Submitted' || c.status === 'Under Review').length;
    const inProgress = complaints.filter((c) => c.status === 'Assigned' || c.status === 'In Progress').length;
    const highPriority = complaints.filter((c) => c.priority === 'High' || c.priority === 'Critical').length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const categoryCounts = {};
    for (const item of complaints) {
      const key = item.category || 'Other';
      categoryCounts[key] = (categoryCounts[key] || 0) + 1;
    }

    const categories = Object.entries(categoryCounts)
      .map(([name, count]) => ({
        name,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);

    return { total, resolved, pending, inProgress, highPriority, resolutionRate, categories };
  }, [complaints]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-navy-900 text-brand-300 flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-brand-400" />
          </div>
          <h3 className="text-base font-bold text-navy-950">Civic Analytics Overview</h3>
        </div>
      }
      subtitle="Live complaint metrics computed from the database"
    >
      {metrics.total === 0 ? (
        <div className="py-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Inbox className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-800">No complaint data available</p>
          <p className="text-xs text-slate-500">Analytics will appear once complaints are submitted.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p className="text-[11px] text-slate-500 font-semibold uppercase">Total Reported</p>
              <p className="text-2xl font-extrabold text-navy-950 mt-1">{metrics.total}</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p className="text-[11px] text-slate-500 font-semibold uppercase">Pending</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">{metrics.pending}</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p className="text-[11px] text-slate-500 font-semibold uppercase">In Progress</p>
              <p className="text-2xl font-extrabold text-cyan-700 mt-1">{metrics.inProgress}</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p className="text-[11px] text-slate-500 font-semibold uppercase">Resolution Rate</p>
              <p className="text-2xl font-extrabold text-emerald-600 mt-1">{metrics.resolutionRate}%</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5">
            <h4 className="text-xs font-bold text-navy-950 uppercase tracking-wide">
              Complaints by Category
            </h4>
            {metrics.categories.map((cat) => (
              <div key={cat.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{cat.name}</span>
                  <span className="font-bold text-navy-900">
                    {cat.count} ({cat.percent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-500"
                    style={{ width: `${cat.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
};
