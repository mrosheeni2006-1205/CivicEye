import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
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

const SECTION_DETAILS = {
  dashboard: {
    title: 'Dashboard',
    description: 'A current overview of complaints and municipal response.'
  },
  complaints: {
    title: 'Complaints',
    description: 'Search, assign, review, and update citizen complaints.'
  },
  departments: {
    title: 'Department Management',
    description: 'Review department workloads and open assigned complaints.'
  },
  verification: {
    title: 'AI Verification',
    description: 'Review repair evidence and existing Gemini verification results.'
  },
  analytics: {
    title: 'Analytics',
    description: 'Complaint and resolution statistics from the current records.'
  }
};

const formatDate = (complaint) =>
  complaint.formattedDate || (complaint.reportedDate
    ? new Date(complaint.reportedDate).toLocaleDateString()
    : '—');

export const AdminDashboardPage = ({ section = 'dashboard' }) => {
  const { user } = useAuth();
  const {
    complaints: sharedComplaints,
    setSelectedComplaint,
    fetchAdminOverview,
    fetchAdminComplaints
  } = useComplaints();
  const { showToast } = useToast();
  const activeSection = SECTION_DETAILS[section] ? section : 'dashboard';

  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [complaints, setComplaints] = useState([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedSeverity, setSelectedSeverity] = useState('All Priorities');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [selectedDepartment, setSelectedDepartment] = useState('All Departments');

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setError('');
    try {
      const result = await fetchAdminOverview();
      setOverview(result.overview || EMPTY_OVERVIEW);
    } catch (loadError) {
      setError(loadError.message || 'Could not load admin overview statistics.');
    } finally {
      setOverviewLoading(false);
    }
  }, [fetchAdminOverview]);

  const loadComplaints = useCallback(async () => {
    setTableLoading(true);
    setError('');
    try {
      const result = await fetchAdminComplaints({
        search: searchQuery.trim(),
        category: selectedCategory,
        priority: selectedSeverity,
        status: selectedStatus,
        department: selectedDepartment
      });
      setComplaints(result.complaints || []);
    } catch (loadError) {
      const message = loadError.message || 'Could not load complaints from the database.';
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

  useEffect(() => {
    if (activeSection !== 'dashboard') return;
    loadOverview();
  }, [activeSection, loadOverview, sharedComplaints]);

  useEffect(() => {
    if (activeSection !== 'complaints') return undefined;
    const timer = setTimeout(loadComplaints, 150);
    return () => clearTimeout(timer);
  }, [activeSection, loadComplaints, sharedComplaints]);

  const handleRefresh = () => {
    if (activeSection === 'dashboard') return loadOverview();
    if (activeSection === 'complaints') return loadComplaints();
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

  const recentComplaints = useMemo(
    () => [...sharedComplaints]
      .sort((a, b) => new Date(b.reportedDate || 0) - new Date(a.reportedDate || 0))
      .slice(0, 5),
    [sharedComplaints]
  );
  const departmentSummary = useMemo(
    () => [...DEPARTMENTS, 'Unassigned'].map((department) => {
      const assigned = sharedComplaints.filter((complaint) =>
        (complaint.department || 'Unassigned') === department
      );
      return {
        department,
        complaints: assigned,
        total: assigned.length,
        active: assigned.filter((complaint) => complaint.status !== 'Resolved').length,
        resolved: assigned.filter((complaint) => complaint.status === 'Resolved').length
      };
    }),
    [sharedComplaints]
  );
  const verificationCandidates = useMemo(
    () => sharedComplaints.filter((complaint) =>
      complaint.status !== 'Resolved' &&
      (complaint.aiVerification || complaint.afterRepairImageUrl || complaint.status === 'In Progress')
    ),
    [sharedComplaints]
  );
  const statusSummary = useMemo(
    () => STATUSES
      .filter((status) => status !== 'All Statuses')
      .map((status) => ({
        status,
        total: sharedComplaints.filter((complaint) => complaint.status === status).length
      })),
    [sharedComplaints]
  );
  const totalComplaints = sharedComplaints.length;
  const resolvedComplaints = sharedComplaints.filter((complaint) => complaint.status === 'Resolved').length;
  const resolutionRate = totalComplaints
    ? Math.round((resolvedComplaints / totalComplaints) * 100)
    : 0;
  const sectionDetails = SECTION_DETAILS[activeSection];
  const isRefreshing = activeSection === 'dashboard' ? overviewLoading : tableLoading;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
            Administrator workspace · {user?.name || 'Admin'}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-navy-950">
            {sectionDetails.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{sectionDetails.description}</p>
        </div>
        {(activeSection === 'dashboard' || activeSection === 'complaints') && (
          <div className="flex gap-2">
            {activeSection === 'complaints' && (
              <Link
                to="/admin/duplicates"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Review possible duplicates
              </Link>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        )}
      </header>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {activeSection === 'dashboard' && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Complaint overview">
            <StatCard title="Total complaints" value={overviewLoading ? '—' : overview.total} icon={Inbox} color="navy" />
            <StatCard title="Pending" value={overviewLoading ? '—' : overview.pending} subtitle="Submitted and under review" icon={Clock} color="amber" />
            <StatCard title="In progress" value={overviewLoading ? '—' : overview.inProgress} subtitle="Assigned and active" icon={PlayCircle} color="cyan" />
            <StatCard title="Resolved" value={overviewLoading ? '—' : overview.resolved} icon={CheckCircle2} color="emerald" />
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">Recent complaints</h3>
                <p className="mt-1 text-xs text-slate-500">Latest reports in the complaint database.</p>
              </div>
              {recentComplaints.length ? (
                <ul className="divide-y divide-slate-100">
                  {recentComplaints.map((complaint) => (
                    <li key={complaint.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedComplaint(complaint)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left hover:bg-slate-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-800">{complaint.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">{complaint.id} · {formatDate(complaint)}</span>
                        </span>
                        <StatusBadge status={complaint.status} size="xs" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-8 text-center text-sm text-slate-500">No complaints have been submitted.</p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">Department summary</h3>
                <p className="mt-1 text-xs text-slate-500">Current complaint assignments by department.</p>
              </div>
              <ul className="divide-y divide-slate-100 px-5">
                {departmentSummary.map((item) => (
                  <li key={item.department} className="flex items-center justify-between gap-4 py-3">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700">
                      <Building2 className="h-4 w-4 shrink-0 text-teal-700" />
                      <span className="truncate">{item.department}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {item.total} total · {item.active} active
                    </span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 px-5 py-3">
                <Link to="/admin/departments" className="text-xs font-semibold text-teal-700 hover:text-teal-900">
                  View department assignments
                </Link>
              </div>
            </section>
          </div>
        </>
      )}

      {activeSection === 'complaints' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="space-y-4 border-b border-slate-100 p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Complaint management</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {tableLoading ? 'Loading complaints…' : `${complaints.length} complaint${complaints.length === 1 ? '' : 's'} shown`}
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 self-start text-xs font-semibold text-rose-600 hover:text-rose-700"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear filters
                </button>
              )}
            </div>
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
              <div className="w-full xl:max-w-md">
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search ID, title, location, or reporter..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <FilterDropdown label="Category" options={CATEGORIES} value={selectedCategory} onChange={setSelectedCategory} icon={Filter} />
                <FilterDropdown label="Priority" options={PRIORITIES} value={selectedSeverity} onChange={setSelectedSeverity} icon={Filter} />
                <FilterDropdown label="Status" options={STATUSES} value={selectedStatus} onChange={setSelectedStatus} icon={Filter} />
                <FilterDropdown label="Department" options={['All Departments', ...DEPARTMENTS]} value={selectedDepartment} onChange={setSelectedDepartment} icon={Building2} />
              </div>
            </div>
          </div>

          {tableLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
              Loading complaints...
            </div>
          ) : complaints.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Inbox className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {hasActiveFilters ? 'No complaints match these filters' : 'No complaints submitted yet'}
              </p>
              {hasActiveFilters && (
                <button type="button" onClick={handleResetFilters} className="mt-3 text-xs font-semibold text-teal-700">
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Complaint</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {complaints.map((complaint) => (
                    <tr
                      key={complaint.id}
                      onClick={() => setSelectedComplaint(complaint)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="max-w-[240px] px-5 py-3">
                        <span className="block truncate font-semibold text-navy-900">{complaint.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {complaint.id} · {complaint.reporter?.name || 'Citizen'}
                        </span>
                      </td>
                      <td className="px-4 py-3">{complaint.category}</td>
                      <td className="max-w-[190px] px-4 py-3">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {complaint.location}
                        </span>
                      </td>
                      <td className="px-4 py-3"><PriorityBadge priority={complaint.priority} size="xs" /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(complaint)}</td>
                      <td className="px-4 py-3">{complaint.department || 'Unassigned'}</td>
                      <td className="px-4 py-3"><StatusBadge status={complaint.status} size="xs" /></td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedComplaint(complaint);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeSection === 'departments' && (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {departmentSummary.map((item) => (
              <article key={item.department} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-teal-700" />
                    <h3 className="text-sm font-semibold text-slate-900">{item.department}</h3>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{item.total}</span>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  {item.active} active · {item.resolved} resolved
                </p>
              </article>
            ))}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">Assigned complaints</h3>
              <p className="mt-1 text-xs text-slate-500">Open a complaint to change its department or status.</p>
            </div>
            {sharedComplaints.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Complaint</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sharedComplaints.map((complaint) => (
                      <tr key={complaint.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-800">{complaint.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">{complaint.id}</p>
                        </td>
                        <td className="px-4 py-3">{complaint.department || 'Unassigned'}</td>
                        <td className="px-4 py-3"><StatusBadge status={complaint.status} size="xs" /></td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedComplaint(complaint)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-white"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-10 text-center text-sm text-slate-500">No complaints have been assigned yet.</p>
            )}
          </section>
        </>
      )}

      {activeSection === 'verification' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">Repair-photo reviews</h3>
            <p className="mt-1 text-xs text-slate-500">
              {verificationCandidates.length} complaints have repair evidence, a verification result, or are in progress.
            </p>
          </div>
          {verificationCandidates.length ? (
            <ul className="divide-y divide-slate-100">
              {verificationCandidates.map((complaint) => (
                <li key={complaint.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">{complaint.title}</h4>
                      <StatusBadge status={complaint.status} size="xs" />
                      {complaint.aiVerification && (
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-800">
                          {complaint.aiVerification.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {complaint.id} · {complaint.reporter?.name || 'Citizen'}
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                      {complaint.afterRepairImageUrl ? 'Repair photo uploaded' : 'Waiting for repair photo'}
                    </p>
                    {complaint.aiVerification?.explanation && (
                      <p className="mt-2 max-w-3xl text-sm text-slate-700">{complaint.aiVerification.explanation}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedComplaint(complaint)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Review photos
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No repair-photo reviews are awaiting attention.</p>
          )}
        </section>
      )}

      {activeSection === 'analytics' && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard title="Total complaints" value={totalComplaints} icon={Inbox} color="navy" />
            <StatCard title="Resolved complaints" value={resolvedComplaints} icon={CheckCircle2} color="emerald" />
            <StatCard title="Resolution rate" value={`${resolutionRate}%`} icon={BarChart3} color="teal" />
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Complaints by status</h3>
              <div className="mt-5 space-y-4">
                {statusSummary.map(({ status, total }) => (
                  <div key={status}>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-slate-600">{status}</span>
                      <span className="font-semibold text-slate-800">{total}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${totalComplaints ? (total / totalComplaints) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Complaints by department</h3>
              <div className="mt-5 space-y-4">
                {departmentSummary.map(({ department, total }) => (
                  <div key={department}>
                    <div className="mb-1.5 flex justify-between gap-3 text-xs">
                      <span className="truncate text-slate-600">{department}</span>
                      <span className="shrink-0 font-semibold text-slate-800">{total}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-navy-800"
                        style={{ width: `${totalComplaints ? (total / totalComplaints) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <p className="text-xs text-slate-500">Statistics are calculated from the current complaint records.</p>
        </>
      )}
    </div>
  );
};
