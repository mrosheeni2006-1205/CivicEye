import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Clock,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Eye,
  Inbox,
  Sparkles,
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useComplaints } from '../context/ComplaintsContext';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { PriorityBadge } from '../components/common/PriorityBadge';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';

export const DashboardPage = () => {
  const { user, isAdmin } = useAuth();
  const { complaints, complaintsLoading, complaintsError, setSelectedComplaint } = useComplaints();

  const myComplaints = useMemo(() => {
    const seen = new Set();
    const filtered = [];
    for (const complaint of complaints) {
      if (!complaint?.id || seen.has(complaint.id)) continue;
      if (!isAdmin && complaint.reporter?.email !== user?.email) continue;
      seen.add(complaint.id);
      filtered.push(complaint);
    }
    return filtered;
  }, [complaints, isAdmin, user?.email]);

  // Dynamic stats computed strictly from actual database records
  const totalCount = myComplaints.length;
  const pendingCount = myComplaints.filter((c) => c.status === 'Submitted' || c.status === 'Under Review').length;
  const inProgressCount = myComplaints.filter((c) => c.status === 'In Progress' || c.status === 'Assigned').length;
  const resolvedCount = myComplaints.filter((c) => c.status === 'Resolved').length;

  const recentComplaints = myComplaints.slice(0, 5);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-navy-900 via-navy-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/20 text-brand-300 text-xs font-semibold border border-brand-400/30">
            <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            <span>{isAdmin ? 'Municipal Operations Overview' : 'Citizen Overview Portal'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {getGreeting()}, <span className="text-brand-300">{user?.name || 'Citizen'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isAdmin
              ? 'Overview of all live complaints stored in the CivicEye database.'
              : 'Your submitted neighborhood infrastructure reports are synced directly with the municipal database.'}
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto z-10">
          <Link
            to={isAdmin ? '/admin' : '/report'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-bold text-xs sm:text-sm shadow-md transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{isAdmin ? 'Open Admin Console' : 'Report New Issue'}</span>
          </Link>
        </div>

        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* Error banner */}
      {complaintsError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{complaintsError}</span>
        </div>
      )}

      {/* Summary Stat Cards (actual database counts only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatCard
          title="Total Complaints"
          value={complaintsLoading ? '—' : totalCount}
          subtitle={isAdmin ? 'All recorded tickets' : 'Your submitted tickets'}
          icon={AlertCircle}
          color="navy"
        />
        <StatCard
          title="Pending Review"
          value={complaintsLoading ? '—' : pendingCount}
          subtitle="Submitted & under review"
          icon={Clock}
          color="amber"
        />
        <StatCard
          title="In Progress"
          value={complaintsLoading ? '—' : inProgressCount}
          subtitle="Assigned & active"
          icon={PlayCircle}
          color="cyan"
        />
        <StatCard
          title="Resolved"
          value={complaintsLoading ? '—' : resolvedCount}
          subtitle="Completed tickets"
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      {/* Main Grid: Recent Complaints + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Recent Complaints Table */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-subtle overflow-hidden">
          <div className="p-5 sm:px-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Recent Complaints</h3>
              <p className="text-xs text-slate-500 mt-0.5">Live records fetched from the database</p>
            </div>
            <Link
              to={isAdmin ? '/admin' : '/my-complaints'}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {complaintsLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
              <span className="text-xs font-medium">Loading complaints...</span>
            </div>
          ) : recentComplaints.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Inbox className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">No complaints yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Submit a civic issue report to track its status and resolution timeline here.
                </p>
              </div>
              <Link
                to="/report"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Report an Issue</span>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4 sm:px-6">Complaint ID</th>
                    <th className="py-3 px-4">Issue Title &amp; Category</th>
                    <th className="py-3 px-4">Reported</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {recentComplaints.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedComplaint(item)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 sm:px-6 font-mono font-bold text-navy-900 whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <span>{item.category}</span>
                          <span>•</span>
                          <span className="truncate">{item.location}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                        {item.formattedDate}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PriorityBadge priority={item.priority} size="xs" />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={item.status} size="xs" />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedComplaint(item);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-800 bg-brand-50 hover:bg-brand-100/70 px-2.5 py-1 rounded-lg transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Live Activity Feed (derived strictly from DB complaints) */}
        <div className="lg:col-span-4 space-y-6">
          <ActivityFeed
            complaints={myComplaints}
            onSelectComplaint={setSelectedComplaint}
          />
        </div>
      </div>
    </div>
  );
};
