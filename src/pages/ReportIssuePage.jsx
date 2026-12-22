import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RotateCcw,
  MapPin,
  Navigation,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Send,
  Crosshair
} from 'lucide-react';
import { ImageUpload } from '../components/forms/ImageUpload';
import { LocationPickerMap } from '../components/map/LocationPickerMap';
import { Modal } from '../components/common/Modal';
import { useComplaints } from '../context/ComplaintsContext';
import { useToast } from '../context/ToastContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { CATEGORIES } from '../data/complaintConstants';
import { DEFAULT_MAP_CENTER, isValidCoordinates } from '../lib/geo';

export const ReportIssuePage = () => {
  const {
    addComplaint,
    checkComplaintDuplicates,
    fetchNearbyComplaints,
    reverseGeocode
  } = useComplaints();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const {
    position: userGpsPosition,
    loading: isLocating,
    error: gpsError,
    permissionDenied,
    detectLocation
  } = useGeolocation();

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Road Damage');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(String(DEFAULT_MAP_CENTER.lat));
  const [longitude, setLongitude] = useState(String(DEFAULT_MAP_CENTER.lng));
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [priority, setPriority] = useState('High');

  // Location Intelligence UI State
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reverseGeocoding, setReverseGeocoding] = useState(false);
  const [detectedAddressHint, setDetectedAddressHint] = useState('');
  const [addressSource, setAddressSource] = useState('');
  const [nearbyDuplicates, setNearbyDuplicates] = useState([]);
  const [checkingNearby, setCheckingNearby] = useState(false);
  const [possibleDuplicateMatches, setPossibleDuplicateMatches] = useState([]);
  const [pendingSubmission, setPendingSubmission] = useState(null);
  const geocodeReqId = useRef(0);
  const autoAttemptedRef = useRef(false);

  // Available categories without "All Categories" filter option
  const validCategories = CATEGORIES.filter((c) => c !== 'All Categories');

  const resolveAddressForCoords = useCallback(
    async (lat, lng, shouldFillInput = true) => {
      const reqId = ++geocodeReqId.current;
      setReverseGeocoding(true);
      try {
        const result = await reverseGeocode(lat, lng);
        if (reqId !== geocodeReqId.current) return;
        setDetectedAddressHint(result.address || '');
        setAddressSource(result.source || '');
        if (shouldFillInput && result.address) {
          setLocation(result.address);
          setErrors((prev) => (prev.location ? { ...prev, location: '' } : prev));
        }
      } catch {
        if (reqId !== geocodeReqId.current) return;
        const fallback = `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
        setDetectedAddressHint(fallback);
        setAddressSource('coordinates');
      } finally {
        if (reqId === geocodeReqId.current) {
          setReverseGeocoding(false);
        }
      }
    },
    [reverseGeocode]
  );

  const handleGetLocation = useCallback(
    async ({ silent = false } = {}) => {
      const outcome = await detectLocation();
      if (outcome.ok && outcome.position) {
        const { lat, lng, accuracy } = outcome.position;
        setLatitude(lat.toFixed(6));
        setLongitude(lng.toFixed(6));
        setLocationAccuracy(accuracy || null);
        setErrors((prev) => ({ ...prev, coordinates: '' }));
        await resolveAddressForCoords(lat, lng, true);
        if (!silent) {
          showToast('Current GPS location detected and mapped!', 'success');
        }
      } else if (!silent && outcome.error) {
        showToast(outcome.error, 'warning');
      }
    },
    [detectLocation, resolveAddressForCoords, showToast]
  );

  // Silently attempt browser GPS detection once when reporting page opens
  useEffect(() => {
    if (autoAttemptedRef.current) return;
    autoAttemptedRef.current = true;
    handleGetLocation({ silent: true });
  }, [handleGetLocation]);

  // Check for nearby existing complaints whenever selected coordinates change
  useEffect(() => {
    if (!isValidCoordinates(latitude, longitude)) {
      setNearbyDuplicates([]);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingNearby(true);
      try {
        const res = await fetchNearbyComplaints({
          lat: Number(latitude),
          lng: Number(longitude),
          radiusKm: 0.75,
          limit: 6
        });
        setNearbyDuplicates(res.complaints || []);
      } catch {
        setNearbyDuplicates([]);
      } finally {
        setCheckingNearby(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [latitude, longitude, fetchNearbyComplaints]);

  const handleMapSelect = useCallback(
    (lat, lng) => {
      setLatitude(lat.toFixed(6));
      setLongitude(lng.toFixed(6));
      setLocationAccuracy(null);
      setErrors((prev) => ({ ...prev, coordinates: '' }));
      resolveAddressForCoords(lat, lng, true);
    },
    [resolveAddressForCoords]
  );

  const handleClearForm = () => {
    setTitle('');
    setCategory('Road Damage');
    setDescription('');
    setImageUrl('');
    setLocation('');
    setLatitude(String(userGpsPosition?.lat ?? DEFAULT_MAP_CENTER.lat));
    setLongitude(String(userGpsPosition?.lng ?? DEFAULT_MAP_CENTER.lng));
    setLocationAccuracy(userGpsPosition?.accuracy ?? null);
    setDetectedAddressHint('');
    setAddressSource('');
    setPriority('High');
    setErrors({});
    showToast('Form cleared.', 'info');
  };

  const validate = () => {
    const errs = {};
    if (!title.trim()) {
      errs.title = 'Issue title is required';
    } else if (title.trim().length < 6) {
      errs.title = 'Please provide a descriptive title (at least 6 characters)';
    }

    if (!category) {
      errs.category = 'Please select a category';
    }

    if (!description.trim()) {
      errs.description = 'Detailed description is required';
    } else if (description.trim().length < 15) {
      errs.description = 'Please describe the problem in more detail (at least 15 characters)';
    }

    if (!imageUrl) {
      errs.imageUrl = 'Please upload or select an evidence photograph';
    }

    if (!location.trim()) {
      errs.location = 'Street address or landmark is required';
    }

    if (!isValidCoordinates(latitude, longitude)) {
      errs.coordinates = 'Valid GPS coordinates are required (latitude -90 to 90, longitude -180 to 180)';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submitComplaint = async (issue) => {
    const created = await addComplaint(issue);
    if (created.possibleDuplicate) {
      showToast(
        'Your report was submitted. Similar reports were flagged for municipal review.',
        'warning',
        'Possible duplicate'
      );
    } else {
      showToast(`Complaint #${created.id} registered with GPS coordinates!`, 'success', 'Report Lodged');
    }
    navigate('/my-complaints');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      showToast('Please fill in all required fields marked in red.', 'warning');
      return;
    }

    const issue = {
      title,
      category,
      description,
      imageUrl,
      location,
      latitude: Number(latitude),
      longitude: Number(longitude),
      locationAccuracy,
      priority
    };

    setIsSubmitting(true);
    try {
      let result;
      try {
        result = await checkComplaintDuplicates(issue);
      } catch (error) {
        console.error('Unable to run the pre-submission duplicate check:', error);
        showToast(
          'Similar reports could not be checked before submission. The server will still check your report.',
          'warning'
        );
        await submitComplaint(issue);
        return;
      }
      if (result.possibleDuplicates?.length) {
        setPendingSubmission(issue);
        setPossibleDuplicateMatches(result.possibleDuplicates);
        return;
      }
      await submitComplaint(issue);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContinueSubmission = async () => {
    if (!pendingSubmission) return;
    setPossibleDuplicateMatches([]);
    setIsSubmitting(true);
    try {
      await submitComplaint(pendingSubmission);
      setPendingSubmission(null);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const dismissDuplicateWarning = () => {
    setPossibleDuplicateMatches([]);
    setPendingSubmission(null);
  };

  const hasCoords = isValidCoordinates(latitude, longitude);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold border border-teal-200 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>AI-Assisted Citizen Submission</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            Report a Civic Issue
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Submit road fissures, sanitation piles, water leaks, or electrical hazards directly to municipal teams with exact GPS pinpointing.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClearForm}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/80 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Clear Form</span>
        </button>
      </div>

      {/* Main Submission Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Visual Evidence */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle">
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs flex items-center justify-center font-bold">1</span>
            <span>Photograph &amp; Visual Evidence</span>
          </h2>

          <ImageUpload
            imageUrl={imageUrl}
            onImageChange={(url) => {
              setImageUrl(url);
              if (errors.imageUrl) setErrors((prev) => ({ ...prev, imageUrl: '' }));
            }}
            onCategorySuggest={(suggested) => {
              setCategory(suggested);
              showToast(`AI auto-selected category "${suggested}" based on image patterns!`, 'info');
            }}
            error={errors.imageUrl}
          />
        </div>

        {/* Section 2: Issue Details */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle space-y-5">
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs flex items-center justify-center font-bold">2</span>
            <span>Issue Details &amp; Severity</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Title */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Issue Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g. Deep pothole opening up on 4th Ave near crosswalk"
                className={`w-full px-4 py-2.5 text-sm rounded-xl border ${
                  errors.title ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 transition-all`}
              />
              {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title}</p>}
            </div>

            {/* Category Dropdown */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Issue Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
                }}
                className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-xs"
              >
                {validCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Urgency / Severity
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['Low', 'Medium', 'High', 'Critical'].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPriority(lvl)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                      priority === lvl
                        ? lvl === 'Critical'
                          ? 'bg-red-50 border-red-300 text-red-700 shadow-xs ring-1 ring-red-400'
                          : lvl === 'High'
                          ? 'bg-orange-50 border-orange-300 text-orange-700 shadow-xs ring-1 ring-orange-400'
                          : lvl === 'Medium'
                          ? 'bg-yellow-50 border-yellow-300 text-yellow-800 shadow-xs ring-1 ring-yellow-400'
                          : 'bg-green-50 border-green-300 text-green-700 shadow-xs ring-1 ring-green-400'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Detailed Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
                }}
                placeholder="Describe size, depth, danger to pedestrians or vehicular traffic, and how long the problem has existed..."
                className={`w-full px-4 py-2.5 text-sm rounded-xl border ${
                  errors.description ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 transition-all`}
              />
              {errors.description && <p className="text-xs text-rose-600 mt-1">{errors.description}</p>}
            </div>
          </div>
        </div>

        {/* Section 3: Interactive GPS Geolocation */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs flex items-center justify-center font-bold">3</span>
                <span>GPS Location &amp; Map Pin</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1 pl-8">
                Auto-detect your GPS position or click/drag the pin on the OpenStreetMap canvas.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleGetLocation({ silent: false })}
              disabled={isLocating}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 font-semibold text-xs border border-teal-200 transition-colors shadow-xs disabled:opacity-60"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{isLocating ? 'Detecting GPS...' : 'Use Current GPS'}</span>
            </button>
          </div>

          {/* Permission denied / GPS error banner */}
          {gpsError && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">
                  {permissionDenied ? 'GPS Permission Denied' : 'GPS Unavailable'}
                </p>
                <p className="text-amber-800 mt-0.5">{gpsError}</p>
              </div>
            </div>
          )}

          {/* Interactive Leaflet Location Picker */}
          <LocationPickerMap
            latitude={latitude}
            longitude={longitude}
            accuracy={locationAccuracy}
            userLocation={userGpsPosition}
            nearbyComplaints={nearbyDuplicates}
            onSelectPosition={handleMapSelect}
            onRequestLocation={() => handleGetLocation({ silent: false })}
            locationLoading={isLocating}
            reverseGeocoding={reverseGeocoding}
          />

          {/* Duplicate / Nearby Reports Awareness Banner */}
          {!checkingNearby && nearbyDuplicates.length > 0 && (
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-navy-950 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-cyan-600" />
                  <span>
                    {nearbyDuplicates.length} existing report{nearbyDuplicates.length === 1 ? '' : 's'} found within 750 m
                  </span>
                </p>
                <span className="text-[10px] font-semibold text-cyan-800 bg-white border border-cyan-200 px-2 py-0.5 rounded-full">
                  Nearby Check
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {nearbyDuplicates.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl px-3 py-2 border border-cyan-100 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{item.title}</p>
                      <p className="text-slate-500 truncate">{item.category} · {item.status}</p>
                    </div>
                    <span className="font-mono font-bold text-teal-700 flex-shrink-0">
                      {item.distanceText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Location Address / Landmark <span className="text-rose-500">*</span>
                </label>
                {detectedAddressHint && addressSource === 'nominatim' && (
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Auto-detected via OpenStreetMap
                  </span>
                )}
              </div>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (errors.location) setErrors((prev) => ({ ...prev, location: '' }));
                  }}
                  placeholder="Detect GPS, click the map, or enter street address / landmark"
                  className={`w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border ${
                    errors.location ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                  } focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-800 transition-all`}
                />
              </div>
              {errors.location && <p className="text-xs text-rose-600 mt-1">{errors.location}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Latitude
              </label>
              <input
                type="text"
                value={latitude}
                onChange={(e) => {
                  setLatitude(e.target.value);
                  if (errors.coordinates) setErrors((prev) => ({ ...prev, coordinates: '' }));
                }}
                placeholder="37.774900"
                className="w-full font-mono px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Longitude
              </label>
              <input
                type="text"
                value={longitude}
                onChange={(e) => {
                  setLongitude(e.target.value);
                  if (errors.coordinates) setErrors((prev) => ({ ...prev, coordinates: '' }));
                }}
                placeholder="-122.419400"
                className="w-full font-mono px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div className="flex items-end">
              <div
                className={`w-full rounded-xl p-2.5 border flex items-center gap-2 text-xs ${
                  hasCoords
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span className="truncate font-medium">
                  {!hasCoords
                    ? 'Invalid coordinates'
                    : locationAccuracy
                    ? `GPS locked (±${locationAccuracy} m)`
                    : 'Map pin coordinates valid'}
                </span>
              </div>
            </div>
          </div>
          {errors.coordinates && <p className="text-xs text-rose-600">{errors.coordinates}</p>}
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleClearForm}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-100 transition-colors"
          >
            Reset Form
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-bold text-sm shadow-md transition-all disabled:opacity-70"
          >
            {isSubmitting ? (
              <span className="animate-pulse">Submitting to CivicEye AI Triage...</span>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Submit Report</span>
              </>
            )}
          </button>
        </div>
      </form>

      <Modal
        isOpen={possibleDuplicateMatches.length > 0}
        onClose={dismissDuplicateWarning}
        title="A similar issue may already be reported"
        subtitle="Please compare these nearby reports before continuing."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            We found {possibleDuplicateMatches.length} open report
            {possibleDuplicateMatches.length === 1 ? '' : 's'} in the same category nearby.
            You can review your details or submit anyway if you have additional information.
          </p>
          <div className="space-y-3">
            {possibleDuplicateMatches.map((match) => (
              <article
                key={match.id}
                className="grid grid-cols-1 sm:grid-cols-[112px_1fr] gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                {match.imageUrl ? (
                  <img
                    src={match.imageUrl}
                    alt={`Reported issue ${match.id}`}
                    className="h-28 w-full rounded-lg object-cover bg-slate-200"
                  />
                ) : (
                  <div className="h-28 rounded-lg bg-slate-200 flex items-center justify-center text-xs text-slate-500">
                    No photo
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-navy-900">{match.id}</span>
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                      {match.distanceText} away
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {Math.round(match.descriptionSimilarity * 100)}% description similarity
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{match.title}</h3>
                  <p className="text-xs font-semibold text-navy-700">
                    {match.category} · {match.status}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">{match.description}</p>
                  <p className="text-xs text-slate-500">
                    {match.location} · {Number(match.latitude).toFixed(5)}, {Number(match.longitude).toFixed(5)}
                  </p>
                </div>
              </article>
            ))}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={dismissDuplicateWarning}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Review my report
            </button>
            <button
              type="button"
              onClick={handleContinueSubmission}
              disabled={isSubmitting}
              className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Submitting…' : 'Submit anyway'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
