import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { useAuth } from '../../context/AuthContext';
import { useComplaints } from '../../context/ComplaintsContext';
import { useToast } from '../../context/ToastContext';
import { DEPARTMENTS, VALID_STATUSES } from '../../data/complaintConstants';
import { isValidCoordinates } from '../../lib/geo';
import {
  MapPin,
  Building2,
  Sparkles,
  CheckCircle2,
  Copy,
  User,
  Clock,
  Navigation,
  Printer,
  Map,
  Save,
  Loader2,
  UploadCloud
} from 'lucide-react';

const getIssueVisibilityLabel = (value) => {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return value || 'Unable to determine';
};

export const ComplaintDetailsModal = ({ complaint, isOpen, onClose }) => {
  const { isAdmin } = useAuth();
  const { updateAdminComplaint, verifyAdminRepair } = useComplaints();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [copied, setCopied] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingRepairPhoto, setIsUploadingRepairPhoto] = useState(false);
  const [isVerifyingRepair, setIsVerifyingRepair] = useState(false);
  const [isApprovingResolution, setIsApprovingResolution] = useState(false);
  const [resolutionReviewed, setResolutionReviewed] = useState(false);

  useEffect(() => {
    if (!complaint) return;
    setSelectedDepartment(
      DEPARTMENTS.includes(complaint.department) ? complaint.department : 'Unassigned'
    );
    setSelectedStatus(complaint.status || 'Submitted');
    setResolutionReviewed(false);
  }, [complaint]);

  if (!complaint) return null;

  const hasValidCoords = isValidCoordinates(complaint.latitude, complaint.longitude);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(complaint.id);
    setCopied(true);
    showToast(`Complaint ID ${complaint.id} copied to clipboard!`, 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleViewOnMap = () => {
    onClose?.();
    navigate(`/explore?focus=${encodeURIComponent(complaint.id)}`);
  };

  const handleSaveAdminChanges = async () => {
    const payload = {};
    if (selectedDepartment !== complaint.department) {
      payload.department = selectedDepartment;
    }
    if (selectedStatus && selectedStatus !== complaint.status) {
      if (selectedStatus === 'Resolved') {
        showToast('Use Admin Final Approval after uploading and verifying the repair photo.', 'warning');
        return;
      }
      payload.status = selectedStatus;
    }

    if (Object.keys(payload).length === 0) {
      showToast('No changes to save.', 'info');
      return;
    }

    setIsSaving(true);
    try {
      await updateAdminComplaint(complaint.id, payload);
      showToast(`Complaint ${complaint.id} updated in database.`, 'success');
    } catch (error) {
      showToast(error.message || 'Could not save complaint changes.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRepairPhotoUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Choose a JPG, PNG, or WebP repair photo.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('The repair photo must be smaller than 10 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => showToast('The repair photo could not be read.', 'error');
    reader.onload = async () => {
      if (typeof reader.result !== 'string' || !reader.result.startsWith('data:image/')) {
        showToast('The selected repair photo could not be read as an image.', 'error');
        return;
      }
      setIsUploadingRepairPhoto(true);
      try {
        await updateAdminComplaint(complaint.id, {
          afterRepairImageUrl: reader.result
        });
        setResolutionReviewed(false);
        showToast('After-repair photo saved to this complaint.', 'success');
      } catch (error) {
        showToast(error.message || 'Could not save the repair photo.', 'error');
      } finally {
        setIsUploadingRepairPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyRepair = async () => {
    setIsVerifyingRepair(true);
    setResolutionReviewed(false);
    try {
      await verifyAdminRepair(complaint.id);
      showToast('Gemini repair verification is ready for your review.', 'success');
    } catch (error) {
      showToast(error.message || 'Could not verify the repair photos.', 'error');
    } finally {
      setIsVerifyingRepair(false);
    }
  };

  const handleApproveResolution = async () => {
    if (!resolutionReviewed) return;
    setIsApprovingResolution(true);
    try {
      await updateAdminComplaint(complaint.id, {
        status: 'Resolved',
        resolutionApproved: true
      });
      setSelectedStatus('Resolved');
      setResolutionReviewed(false);
      showToast('Resolution approved and complaint marked resolved.', 'success');
    } catch (error) {
      showToast(error.message || 'Could not approve this resolution.', 'error');
    } finally {
      setIsApprovingResolution(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const departmentChanged = selectedDepartment !== (complaint.department || 'Unassigned');
  const statusChanged = Boolean(selectedStatus && selectedStatus !== complaint.status);
  const hasUnsavedChanges = departmentChanged || statusChanged;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title={
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm font-bold text-navy-800 bg-navy-50 px-2.5 py-1 rounded-lg border border-navy-100">
            {complaint.id}
          </span>
          <span className="text-slate-800 font-bold text-base truncate max-w-md">
            {complaint.title}
          </span>
        </div>
      }
      subtitle={`Lodged on ${complaint.formattedDate} • ${complaint.category}`}
    >
      {isAdmin ? (
        <div className="space-y-5">
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-navy-950">1. Complaint Information</h3>
            <p className="text-xs text-slate-600">{complaint.description}</p>
            <p className="text-xs text-slate-500">{complaint.location}</p>
            <p className="text-[11px] text-slate-500">Reported by {complaint.reporter?.name || 'Citizen'}</p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-navy-950">2. Original Complaint Photo</h3>
            {complaint.imageUrl ? (
              <img
                src={complaint.imageUrl}
                alt={`Original evidence for ${complaint.title}`}
                className="max-h-72 w-full rounded-xl border border-slate-200 bg-slate-100 object-contain"
              />
            ) : (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">No original complaint photo is attached. Gemini comparison cannot run.</p>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-navy-950">3. Department and Current Status</h3>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-[11px] font-semibold text-slate-600">
                Department
                <select
                  value={selectedDepartment}
                  onChange={(event) => setSelectedDepartment(event.target.value)}
                  aria-label="Assign department"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
                >
                  <option value="Unassigned">Unassigned</option>
                  {DEPARTMENTS.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </select>
              </label>
              <label className="flex-1 text-[11px] font-semibold text-slate-600">
                Current status
                <select
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  aria-label="Update complaint status"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
                >
                  {VALID_STATUSES.filter((status) => status !== 'Resolved' || complaint.status === 'Resolved').map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={handleSaveAdminChanges}
                disabled={isSaving || !hasUnsavedChanges}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save changes
              </button>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-navy-950">4. After-Repair Photo Upload</h3>
            {complaint.afterRepairImageUrl && (
              <img
                src={complaint.afterRepairImageUrl}
                alt={`After-repair evidence for ${complaint.title}`}
                className="max-h-72 w-full rounded-xl border border-slate-200 bg-slate-100 object-contain"
              />
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                {isUploadingRepairPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                {complaint.afterRepairImageUrl ? 'Replace repair photo' : 'Upload repair photo *'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleRepairPhotoUpload}
                  disabled={isUploadingRepairPhoto}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={handleVerifyRepair}
                disabled={!complaint.afterRepairImageUrl || !complaint.imageUrl || isVerifyingRepair || isUploadingRepairPhoto}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isVerifyingRepair ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Verify with Gemini
              </button>
            </div>
            <p className="text-[11px] text-slate-500">A repair photo is required before this complaint can be resolved. JPG, PNG, or WebP up to 10 MB.</p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-navy-950">5. AI Verification Result</h3>
            {complaint.aiVerification ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                    complaint.aiVerification.status === 'Verified'
                      ? 'bg-emerald-100 text-emerald-800'
                      : complaint.aiVerification.status === 'Needs Attention'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                  }`}>
                    {complaint.aiVerification.status}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Issue still visible: {getIssueVisibilityLabel(complaint.aiVerification.originalIssueStillVisible)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{complaint.aiVerification.explanation}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  AI assistance only. The administrator makes the final resolution decision.
                </p>
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                Upload both photos and run AI verification. If the check is unavailable, the complaint cannot be approved through this workflow.
              </p>
            )}
          </section>

          <section className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-bold text-navy-950">6. Admin Final Approval</h3>
            {complaint.status === 'Resolved' && complaint.resolutionApproved ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Resolution approved by {complaint.resolutionApprovedBy?.name || 'an administrator'}.
              </p>
            ) : (
              <>
                <label className="flex items-start gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={resolutionReviewed}
                    onChange={(event) => setResolutionReviewed(event.target.checked)}
                    disabled={!complaint.aiVerification || !complaint.afterRepairImageUrl}
                    className="mt-0.5 accent-teal-600"
                  />
                  <span>I reviewed the AI result and approve marking this complaint resolved.</span>
                </label>
                <button
                  type="button"
                  onClick={handleApproveResolution}
                  disabled={!resolutionReviewed || !complaint.aiVerification || !complaint.afterRepairImageUrl || isApprovingResolution}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isApprovingResolution && <Loader2 className="h-4 w-4 animate-spin" />}
                  Approve and mark resolved
                </button>
              </>
            )}
          </section>
        </div>
      ) : (
      <div className="space-y-6">
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={complaint.status} size="lg" />
            <PriorityBadge priority={complaint.priority} size="lg" />
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-white px-2.5 py-1 rounded-md border border-slate-200">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              {complaint.department || 'Unassigned'}
            </span>
          </div>
        </div>

        {/* Media Preview & Core Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Image Container */}
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video md:aspect-auto h-56 md:h-64 shadow-xs group">
            {complaint.imageUrl ? (
              <img
                src={complaint.imageUrl}
                alt={complaint.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-navy-50 to-teal-50 text-navy-400">
                <MapPin className="w-8 h-8" />
                <span className="text-xs font-medium">No photo attached</span>
              </div>
            )}
            {complaint.imageUrl && (
              <div className="absolute top-3 left-3 bg-navy-950/75 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-md flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-brand-300" />
                Submitted Evidence Photo
              </div>
            )}
          </div>

          {/* Location & Reporter Info */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Location &amp; Coordinates</h4>
                <div className="mt-1 flex items-start gap-2 text-sm text-slate-800 font-medium">
                  <MapPin className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
                  <span>{complaint.location}</span>
                </div>
                {hasValidCoords && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 pl-6">
                    <Navigation className="w-3 h-3 text-slate-400" />
                    <span>
                      Lat: {Number(complaint.latitude).toFixed(5)}, Lon: {Number(complaint.longitude).toFixed(5)}
                    </span>
                  </div>
                )}
                {hasValidCoords && (
                  <button
                    type="button"
                    onClick={handleViewOnMap}
                    className="mt-2 ml-6 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 text-xs font-semibold transition-colors"
                  >
                    <Map className="w-3.5 h-3.5" />
                    <span>View on Interactive Map</span>
                  </button>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Citizen Reporter</h4>
                <div className="mt-1 flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200">
                  {complaint.reporter?.avatar ? (
                    <img
                      src={complaint.reporter.avatar}
                      alt={complaint.reporter?.name || 'Citizen Reporter'}
                      className="w-9 h-9 rounded-full object-cover border border-slate-100"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center border border-slate-200">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                  <div className="text-xs min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{complaint.reporter?.name || 'CivicEye Citizen'}</p>
                    <p className="text-slate-500 truncate">{complaint.reporter?.email || 'Verified CivicEye Citizen'}</p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Assigned Field Unit</h4>
                <p className="mt-1 text-xs font-medium text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100 flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-brand-600" />
                  {complaint.assignedOfficer || 'Pending Assignment'}
                </p>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied!' : 'Copy ID'}
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                title="Print ticket record"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>

        {complaint.afterRepairImageUrl && (
          <section className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">After-Repair Evidence</h4>
            <img
              src={complaint.afterRepairImageUrl}
              alt={`After-repair evidence for ${complaint.title}`}
              className="max-h-72 w-full rounded-xl border border-slate-200 bg-slate-100 object-contain"
            />
            {complaint.aiVerification && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-800">
                  AI repair check: {complaint.aiVerification.status}
                </p>
                <p className="mt-1 text-xs text-slate-600">{complaint.aiVerification.explanation}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Issue still visible: {getIssueVisibilityLabel(complaint.aiVerification.originalIssueStillVisible)}
                  {complaint.resolutionApproved ? ' · Resolution approved by the municipality' : ''}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Detailed Description */}
        <div>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Detailed Description</h4>
          <p className="mt-2 text-sm text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-xl border border-slate-100">
            {complaint.description}
          </p>
        </div>

        {/* AI Smart Assessment Card */}
        {complaint.aiAnalysis && (
          <div className="bg-gradient-to-br from-brand-50/60 to-sky-50/60 border border-brand-200/80 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-teal-500 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-navy-950 uppercase tracking-wide">CivicEye AI Triage Assessment</h4>
                  <p className="text-[11px] text-brand-700">Automated computer vision &amp; geo-spatial classification</p>
                </div>
              </div>
              <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-brand-100 text-brand-800 border border-brand-200">
                {complaint.aiAnalysis.confidenceScore} Confidence
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-3 pt-3 border-t border-brand-200/50">
              <div>
                <span className="text-slate-500 font-medium">Detected Pattern:</span>
                <p className="font-semibold text-slate-900 mt-0.5">{complaint.aiAnalysis.detectedIssue}</p>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Priority / Severity:</span>
                <p className="font-semibold text-slate-900 mt-0.5">{complaint.aiAnalysis.severityLevel}</p>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Duplicate Deduplication:</span>
                <p className="font-semibold text-emerald-700 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {complaint.aiAnalysis.duplicateDetected ? 'Linked to cluster' : 'Unique incident verified'}
                </p>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Recommended Authority:</span>
                <p className="font-semibold text-slate-900 mt-0.5">{complaint.aiAnalysis.suggestedDepartment}</p>
              </div>
            </div>
          </div>
        )}

        {/* Resolution Timeline */}
        <div>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Resolution Progress Timeline</h4>
          <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {complaint.timeline?.length ? (
              complaint.timeline.map((step, idx) => (
                <div key={idx} className="relative flex items-start gap-3">
                  <span className="absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-white bg-teal-500 ring-2 ring-teal-100" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{step.status}</span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3" />
                        {step.date}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{step.note}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400">No timeline entries recorded yet.</p>
            )}
          </div>
        </div>
      </div>
      )}
    </Modal>
  );
};
