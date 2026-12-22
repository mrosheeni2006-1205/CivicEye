import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Inbox,
  Loader2,
  MapPin,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  X
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useComplaints } from '../context/ComplaintsContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { PriorityBadge } from '../components/common/PriorityBadge';
import { SearchBar } from '../components/common/SearchBar';
import { FilterDropdown } from '../components/common/FilterDropdown';
import {
  CATEGORIES,
  DEPARTMENTS,
  PRIORITIES,
  STATUSES
} from '../data/complaintConstants';

const EMPTY_OVERVIEW = {
  total: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
  highPriority: 0
};

export const AdminDashboardPage = () => {
  const { user } = useAuth();
  const {
    complaints: sharedComplaints,
    setSelectedComplaint,
    fetchAdminOverview,
    fetchAdminComplaints
  } = useComplaints();
  const { showToast } = useToast();

  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [complaints, setComplaints] = useState([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedSeverity, setSelectedSeverity] = useState('All Priorities');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [selectedDepartment, setSelectedDepartment] = useState('All Departments');

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await fetchAdminOverview();
      setOverview(res.overview || EMPTY_OVERVIEW);
    } catch (err) {
      setError(err.message || 'Could not load admin overview statistics.');
    } finally {
      setOverviewLoading(false);
    }
  }, [fetchAdminOverview]);

  const loadComplaints = useCallback(async () => {
    setTableLoading(true);
    setError('');
    try {
      const res = await fetchAdminComplaints({
        search: searchQuery.trim(),
        category: selectedCategory,
        priority: selectedSeverity,
        status: selectedStatus,
        department: selectedDepartment
      });
      setComplaints(res.complaints || []);
    } catch (err) {
      const message = err.message || 'Could not load complaints from the database.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setTableLoading(false);
    }
  }, [
    fetchAdminComplaints,
    searchQuery,
    selectedCategory,
    selectedSeverity,
    selectedStatus,
    selectedDepartment,
    showToast
  ]);

  // Refresh overview whenever shared complaints change (e.g. after modal assignment/status save)
  useEffect(() => {
    loadOverview();
  }, [loadOverview, sharedComplaints]);

  // Fetch filtered complaints from backend when filters or shared complaints change
  useEffect(() => {
    const timer = setTimeout(() => {
      loadComplaints();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadComplaints, sharedComplaints]);

  const handleRefresh = async () => {
    await Promise.all([loadOverview(), loadComplaints()]);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Categories');
    setSelectedSeverity('All Priorities');
    setSelectedStatus('All Statuses');
    setSelectedDepartment('All Departments');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All Categories' ||
    selectedSeverity !== 'All Priorities' ||
    selectedStatus !== 'All Statuses' ||
    selectedDepartment !== 'All Departments';

  const verificationCandidates = sharedComplaints.filter((complaint) =>
    complaint.status !== 'Resolved' &&
    (complaint.status === 'In Progress' || complaint.afterRepairImageUrl)
  );

  return (
    <div id="dashboard" className="space-y-6">
      {/* Admin Header Banner */}
      <div className="bg-gradient-to-r from-navy-900 via-navy-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/20 text-brand-300 text-xs font-semibold border border-brand-400/30">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
            <span>Administrator Operations Console</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Admin Dashboard &amp; Assignment
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Signed in as <span className="font-semibold text-white">{user?.name}</span>. Monitor live database metrics, review submitted complaints, assign departments, and update resolution statuses.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={overviewLoading || tableLoading}
          className="self-start md:self-auto z-10 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-bold text-xs sm:text-sm shadow-md transition-all disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${overviewLoading || tableLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>

        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* A. Admin Overview KPI Cards (from actual database) */}
      <div id="analytics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Complaints"
          value={overviewLoading ? '—' : overview.total}
          subtitle="All stored tickets"
          icon={AlertCircle}
          color="navy"
        />
        <StatCard
          title="Pending"
          value={overviewLoading ? '—' : overview.pending}
          subtitle="Submitted & review"
          icon={Clock}
          color="amber"
        />
        <StatCard
          title="In Progress"
          value={overviewLoading ? '—' : overview.inProgress}
          subtitle="Assigned & active"
          icon={PlayCircle}
          color="cyan"
        />
        <StatCard
          title="Resolved"
          value={overviewLoading ? '—' : overview.resolved}
          subtitle="Completed tickets"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="High Priority"
          value={overviewLoading ? '—' : overview.highPriority}
          subtitle="High & critical"
          icon={AlertTriangle}
          color="rose"
        />
      </div>

      <section id="verification" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">AI Repair Verification</h3>
          <p className="mt-1 text-xs text-slate-500">
            {verificationCandidates.length} active complaint{verificationCandidates.length === 1 ? '' : 's'} ready for repair review.
            Open a complaint to upload a repair photo, compare it with the original, and approve resolution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {verificationCandidates[0] && (
            <button
              type="button"
              onClick={() => setSelectedComplaint(verificationCandidates[0])}
              className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Review next complaint
            </button>
          )}
          <Link
            to="/admin/duplicates"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Review possible duplicates
          </Link>
        </div>
      </section>

      {/* B. Complaint Management Section */}
      <div id="complaints" className="bg-white rounded-2xl border border-slate-200/90 shadow-subtle overflow-hidden">
        {/* Controls Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Complaint Management
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {tableLoading
                  ? 'Loading complaints from database...'
                  : `${complaints.length} complaint${complaints.length === 1 ? '' : 's'} shown`}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="self-start sm:self-auto inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div id="departments" className="space-y-2">
            <p className="text-[11px] text-slate-500">
              Department Management: filter by department here, then select Manage on a complaint to assign or reassign it.
            </p>
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
              <div className="flex-1 lg:max-w-md">
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search by ID, title, location, or reporter..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <FilterDropdown
                  label="Filter by category"
                  options={CATEGORIES}
                  value={selectedCategory}
                  onChange={setSelectedCategory}
                  icon={Filter}
                />
                <FilterDropdown
                  label="Filter by severity"
                  options={PRIORITIES}
                  value={selectedSeverity}
                  onChange={setSelectedSeverity}
                  icon={Filter}
                />
                <FilterDropdown
                  label="Filter by status"
                  options={STATUSES}
                  value={selectedStatus}
                  onChange={setSelectedStatus}
                  icon={Filter}
                />
                <FilterDropdown
                  label="Filter by department"
                  options={['All Departments', ...DEPARTMENTS]}
                  value={selectedDepartment}
                  onChange={setSelectedDepartment}
                  icon={Building2}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Table Content */}
        {tableLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            <span className="text-xs font-medium">Loading complaints...</span>
          </div>
        ) : complaints.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Inbox className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">
                {hasActiveFilters ? 'No complaints match these filters' : 'No complaints submitted yet'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {hasActiveFilters
                  ? 'Try broadening your search or resetting the category, severity, and status filters.'
                  : 'Submitted citizen complaints will appear here automatically.'}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 hover:bg-brand-100 transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6 whitespace-nowrap">Complaint ID</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Severity</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {complaints.map((item) => {
                  const isStandardDept = DEPARTMENTS.includes(item.department);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedComplaint(item)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 sm:px-6 font-mono font-bold text-navy-900 whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <div className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.reporter?.name || 'Citizen'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div className="flex items-center gap-1 text-slate-600 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{item.location}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PriorityBadge priority={item.priority} size="xs" />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                        {item.formattedDate}
                      </td>
                      <td className="py-3.5 px-4 max-w-[190px]">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md truncate max-w-full ${
                            isStandardDept
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : 'bg-slate-50 text-slate-600 border border-slate-200'
                          }`}
                          title={item.department || 'Unassigned'}
                        >
                          <Building2 className="w-3 h-3 flex-shrink-0 opacity-70" />
                          <span className="truncate">{item.department || 'Unassigned'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={item.status} size="xs" />
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedComplaint(item);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900 bg-brand-50 hover:bg-brand-100/80 px-2.5 py-1.5 rounded-lg transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
