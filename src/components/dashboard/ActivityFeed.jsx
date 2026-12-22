import React, { useMemo } from 'react';
import { Sparkles, Truck, CheckCircle2, Clock, Activity } from 'lucide-react';

export const ActivityFeed = ({ complaints = [], onSelectComplaint }) => {
  const activities = useMemo(() => {
    const entries = [];
    const seen = new Set();

    for (const complaint of complaints) {
      if (!complaint?.id || !Array.isArray(complaint.timeline)) continue;
      const reportedMs = new Date(complaint.reportedDate || 0).getTime() || 0;

      complaint.timeline.forEach((step, idx) => {
        const key = `${complaint.id}|${step.status}|${step.date}|${step.note}`;
        if (seen.has(key)) return;
        seen.add(key);

        entries.push({
          id: `${complaint.id}-${idx}`,
          complaint,
          complaintId: complaint.id,
          title: complaint.title,
          status: step.status,
          note: step.note,
          date: step.date,
          sortOrder: reportedMs + idx
        });
      });
    }

    return entries
      .sort((a, b) => b.sortOrder - a.sortOrder)
      .slice(0, 6);
  }, [complaints]);

  const getIcon = (status) => {
    switch (status) {
      case 'Under Review':
        return <Sparkles className="w-3.5 h-3.5 text-brand-500" />;
      case 'Assigned':
        return <Truck className="w-3.5 h-3.5 text-amber-500" />;
      case 'Resolved':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
      default:
        return <Clock className="w-3.5 h-3.5 text-sky-500" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-subtle">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Activity</h3>
          <p className="text-[11px] text-slate-400">Latest status updates from stored complaints</p>
        </div>
        {activities.length > 0 && (
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
        )}
      </div>

      {activities.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Activity className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-slate-700">No recent activity</p>
          <p className="text-[11px] text-slate-400">
            Timeline updates will appear here as complaints are submitted and processed.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {activities.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => onSelectComplaint?.(act.complaint)}
              className="w-full text-left flex items-start gap-3 hover:bg-slate-50 p-1.5 -m-1.5 rounded-xl transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                {getIcon(act.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 truncate">{act.status}</span>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">{act.date}</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{act.note}</p>
                <div className="mt-1 flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded flex-shrink-0">
                    {act.complaintId}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 truncate">
                    {act.title}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
