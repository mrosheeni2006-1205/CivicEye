import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Filter,
  Compass,
  Crosshair,
  Loader2,
  AlertCircle,
  X,
  Flame,
  Navigation,
  MapPin
} from 'lucide-react';
import { useComplaints } from '../context/ComplaintsContext';
import { useToast } from '../context/ToastContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { SearchBar } from '../components/common/SearchBar';
import { FilterDropdown } from '../components/common/FilterDropdown';
import { ComplaintCard } from '../components/dashboard/ComplaintCard';
import { CivicIssueMap } from '../components/map/CivicIssueMap';
import { NearbyComplaintsPanel } from '../components/map/NearbyComplaintsPanel';
import { HotspotPanel } from '../components/map/HotspotPanel';
import { CATEGORIES, PRIORITIES, STATUSES } from '../data/complaintConstants';

const RADIUS_OPTIONS = [1, 2, 5, 10, 25];

export const ExploreIssuesPage = () => {
  const {
    complaints: allComplaints,
    setSelectedComplaint,
    fetchFilteredComplaints,
    fetchNearbyComplaints,
    fetchHotspots
  } = useComplaints();
  const { showToast } = useToast();
  const {
    position: userLocation,
    loading: locationLoading,
    error: locationError,
    permissionDenied,
    detectLocation,
    clearLocation
  } = useGeolocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedPriority, setSelectedPriority] = useState('All Priorities');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [nearMeActive, setNearMeActive] = useState(false);
  const [nearMeRadiusKm, setNearMeRadiusKm] = useState(5);

  // Map UI State
  const [viewMode, setViewMode] = useState('Clusters'); // 'Clusters' | 'Markers' | 'Heatmap'
  const [baseLayer, setBaseLayer] = useState('Standard');
  const [showHotspots, setShowHotspots] = useState(true);
  const [focusTarget, setFocusTarget] = useState(null);

  // Backend Data State
  const [filteredComplaints, setFilteredComplaints] = useState([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');

  const [nearbyData, setNearbyData] = useState({ complaints: [], totalInRadius: 0 });
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');

  const [hotspotData, setHotspotData] = useState({ hotspots: [], totalFlaggedComplaints: 0 });
  const [hotspotsLoading, setHotspotsLoading] = useState(true);

  // Fetch filtered complaints from backend whenever filters, GPS, or base complaints change
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setMapLoading(true);
      setMapError('');
      try {
        const params = {
          search: searchQuery.trim(),
          category: selectedCategory,
          priority: selectedPriority,
          status: selectedStatus
        };
        if (userLocation) {
          params.lat = userLocation.lat;
          params.lng = userLocation.lng;
          if (nearMeActive) {
            params.radiusKm = nearMeRadiusKm;
            params.sort = 'nearest';
          }
        }
        const res = await fetchFilteredComplaints(params);
        if (!cancelled) {
          setFilteredComplaints(res.complaints || []);
        }
      } catch (error) {
        if (!cancelled) {
          setMapError(error.message || 'Failed to load map complaints from the server.');
        }
      } finally {
        if (!cancelled) setMapLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    allComplaints,
    searchQuery,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    userLocation,
    nearMeActive,
    nearMeRadiusKm,
    fetchFilteredComplaints
  ]);

  // Fetch backend hotspot intelligence matching current category/priority/status/search filters
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setHotspotsLoading(true);
      try {
        const res = await fetchHotspots({
          search: searchQuery.trim(),
          category: selectedCategory,
          priority: selectedPriority,
          status: selectedStatus,
          radiusKm: 1.2,
          minCount: 2
        });
        if (!cancelled) {
          setHotspotData({
            hotspots: res.hotspots || [],
            totalFlaggedComplaints: res.totalFlaggedComplaints || 0
          });
        }
      } catch {
        if (!cancelled) {
          setHotspotData({ hotspots: [], totalFlaggedComplaints: 0 });
        }
      } finally {
        if (!cancelled) setHotspotsLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    allComplaints,
    searchQuery,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    fetchHotspots
  ]);

  // Fetch nearby complaints whenever userLocation or radius/filters change
  useEffect(() => {
    if (!userLocation) {
      setNearbyData({ complaints: [], totalInRadius: 0 });
      setNearbyError('');
      return;
    }

    let cancelled = false;
    const loadNearby = async () => {
      setNearbyLoading(true);
      setNearbyError('');
      try {
        const res = await fetchNearbyComplaints({
          lat: userLocation.lat,
          lng: userLocation.lng,
          radiusKm: nearMeRadiusKm,
          category: selectedCategory,
          priority: selectedPriority,
          status: selectedStatus,
          limit: 20
        });
        if (!cancelled) {
          setNearbyData({
            complaints: res.complaints || [],
            totalInRadius: res.totalInRadius || 0
          });
        }
      } catch (error) {
        if (!cancelled) {
          setNearbyError(error.message || 'Could not retrieve nearby complaints.');
        }
      } finally {
        if (!cancelled) setNearbyLoading(false);
      }
    };

    loadNearby();
    return () => {
      cancelled = true;
    };
  }, [
    allComplaints,
    userLocation,
    nearMeRadiusKm,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    fetchNearbyComplaints
  ]);

  // Handle deep-link focus (?focus=CE-2024-8901) from ComplaintDetailsModal
  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (!focusId || filteredComplaints.length === 0) return;

    const target = filteredComplaints.find((item) => item.id === focusId);
    if (target) {
      setFocusTarget({
        lat: Number(target.latitude),
        lng: Number(target.longitude),
        zoom: 16,
        complaintId: target.id,
        ts: Date.now()
      });
      const next = new URLSearchParams(searchParams);
      next.delete('focus');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, filteredComplaints]);

  const handleRequestLocation = useCallback(async () => {
    const outcome = await detectLocation();
    if (outcome.ok && outcome.position) {
      setFocusTarget({
        lat: outcome.position.lat,
        lng: outcome.position.lng,
        zoom: 14,
        ts: Date.now()
      });
      showToast('Centered on your current GPS location.', 'success');
    } else if (outcome.error) {
      showToast(outcome.error, 'warning');
    }
  }, [detectLocation, showToast]);

  const handleToggleNearMe = async () => {
    if (nearMeActive) {
      setNearMeActive(false);
      return;
    }

    if (userLocation) {
      setNearMeActive(true);
      setFocusTarget({
        lat: userLocation.lat,
        lng: userLocation.lng,
        zoom: nearMeRadiusKm <= 2 ? 14 : nearMeRadiusKm <= 10 ? 12 : 11,
        ts: Date.now()
      });
      return;
    }

    const outcome = await detectLocation();
    if (outcome.ok && outcome.position) {
      setNearMeActive(true);
      setFocusTarget({
        lat: outcome.position.lat,
        lng: outcome.position.lng,
        zoom: nearMeRadiusKm <= 2 ? 14 : 12,
        ts: Date.now()
      });
      showToast(`Filtering issues within ${nearMeRadiusKm} km of your location.`, 'success');
    } else if (outcome.error) {
      showToast(outcome.error, 'warning');
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Categories');
    setSelectedPriority('All Priorities');
    setSelectedStatus('All Statuses');
    setNearMeActive(false);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All Categories' ||
    selectedPriority !== 'All Priorities' ||
    selectedStatus !== 'All Statuses' ||
    nearMeActive;

  const criticalCount = filteredComplaints.filter((c) => c.priority === 'Critical').length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-50 text-cyan-800 text-xs font-semibold border border-cyan-200 mb-2">
            <Compass className="w-3.5 h-3.5 text-cyan-600" />
            <span>GPS-Based Location Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            Explore Citywide Civic Issues
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Interactive OpenStreetMap view powered by live backend coordinates, nearby distance sorting, and hotspot detection.
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Visible</p>
            <p className="text-lg font-extrabold text-navy-950">{filteredComplaints.length}</p>
          </div>
          <div className="bg-red-50/70 border border-red-200/80 rounded-2xl px-4 py-2.5 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-600">Critical</p>
            <p className="text-lg font-extrabold text-red-700">{criticalCount}</p>
          </div>
          <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl px-4 py-2.5 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600 flex items-center justify-center gap-1">
              <Flame className="w-3 h-3" />
              Hotspots
            </p>
            <p className="text-lg font-extrabold text-rose-700">{hotspotData.hotspots.length}</p>
          </div>
        </div>
      </div>

      {/* Location Error Notice (if GPS denied or unavailable) */}
      {locationError && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {permissionDenied ? 'Location Permission Denied' : 'Location Unavailable'}
              </p>
              <p className="text-amber-800 mt-0.5">{locationError}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={handleRequestLocation}
              disabled={locationLoading}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 transition-colors"
            >
              Retry GPS
            </button>
            <button
              type="button"
              onClick={clearLocation}
              aria-label="Dismiss location notice"
              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Search & Location Filter Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-subtle space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex-1 lg:max-w-md">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search neighborhood, street, ID, or category..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterDropdown
              options={CATEGORIES}
              value={selectedCategory}
              onChange={setSelectedCategory}
              icon={Filter}
            />

            <FilterDropdown
              options={PRIORITIES}
              value={selectedPriority}
              onChange={setSelectedPriority}
              icon={Filter}
            />

            <FilterDropdown
              options={STATUSES}
              value={selectedStatus}
              onChange={setSelectedStatus}
              icon={Filter}
            />

            <button
              type="button"
              onClick={handleToggleNearMe}
              disabled={locationLoading}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all disabled:opacity-60 ${
                nearMeActive
                  ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                  : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
              }`}
            >
              {locationLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{nearMeActive ? `Near Me (${nearMeRadiusKm} km)` : 'Near Me'}</span>
            </button>

            {nearMeActive && (
              <select
                value={nearMeRadiusKm}
                onChange={(e) => setNearMeRadiusKm(Number(e.target.value))}
                aria-label="Near Me distance radius"
                className="text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-xl px-2.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
              >
                {RADIUS_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r} km radius
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {(hasActiveFilters || userLocation) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-2 text-slate-500">
              {userLocation && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-medium font-mono text-[11px]">
                  <Navigation className="w-3 h-3" />
                  GPS: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                </span>
              )}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear all filters</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Error banner if API fetch failed */}
      {mapError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{mapError}</span>
        </div>
      )}

      {/* Main Interactive OpenStreetMap */}
      <CivicIssueMap
        complaints={filteredComplaints}
        hotspots={hotspotData.hotspots}
        userLocation={userLocation}
        nearMeActive={nearMeActive}
        nearMeRadiusKm={nearMeRadiusKm}
        locationLoading={locationLoading}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        baseLayer={baseLayer}
        onBaseLayerChange={setBaseLayer}
        showHotspots={showHotspots}
        onToggleHotspots={() => setShowHotspots((prev) => !prev)}
        focusTarget={focusTarget}
        onSelectComplaint={setSelectedComplaint}
        onRequestLocation={handleRequestLocation}
        loading={mapLoading}
      />

      {/* Location Intelligence Side-by-Side Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <NearbyComplaintsPanel
          userLocation={userLocation}
          locationLoading={locationLoading}
          locationError={locationError}
          radiusKm={nearMeRadiusKm}
          onRadiusChange={setNearMeRadiusKm}
          onDetectLocation={handleRequestLocation}
          nearbyComplaints={nearbyData.complaints}
          totalInRadius={nearbyData.totalInRadius}
          loading={nearbyLoading}
          error={nearbyError}
          onSelectOnMap={(item) =>
            setFocusTarget({
              lat: Number(item.latitude),
              lng: Number(item.longitude),
              zoom: 16,
              complaintId: item.id,
              ts: Date.now()
            })
          }
          onOpenDetails={setSelectedComplaint}
        />

        <HotspotPanel
          hotspots={hotspotData.hotspots}
          totalFlaggedComplaints={hotspotData.totalFlaggedComplaints}
          loading={hotspotsLoading}
          isHeatmapActive={viewMode === 'Heatmap'}
          onToggleHeatmap={() =>
            setViewMode((prev) => (prev === 'Heatmap' ? 'Clusters' : 'Heatmap'))
          }
          onInspectHotspot={(spot) => {
            setShowHotspots(true);
            setFocusTarget({
              lat: spot.latitude,
              lng: spot.longitude,
              zoom: 15,
              ts: Date.now()
            });
          }}
        />
      </div>

      {/* Issues Grid Cards */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <MapPin className="w-5 h-5 text-teal-600" />
            <span>Reported Infrastructure Incidents ({filteredComplaints.length})</span>
          </h2>
          <span className="text-xs text-slate-500">
            {nearMeActive ? 'Sorted by nearest to your GPS location' : 'Click any card to inspect AI analysis & timeline'}
          </span>
        </div>

        {mapLoading && filteredComplaints.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/90 shadow-subtle flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            <p className="text-sm font-medium">Loading live complaints...</p>
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/90 shadow-subtle">
            <p className="text-sm font-semibold text-slate-700">
              {hasActiveFilters ? 'No issues match the selected criteria.' : 'No complaints submitted yet.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {hasActiveFilters
                ? 'Try clearing filters or expanding the Near Me radius.'
                : 'Submitted complaints with GPS coordinates will appear on the map automatically.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredComplaints.map((item) => (
              <ComplaintCard
                key={item.id}
                complaint={item}
                onClick={() => setSelectedComplaint(item)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
