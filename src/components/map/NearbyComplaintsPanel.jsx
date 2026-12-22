import React from 'react';
import {
  Crosshair,
  MapPin,
  Navigation,
  AlertCircle,
  Loader2,
  ArrowRight,
  Compass
} from 'lucide-react';
import { PriorityBadge } from '../common/PriorityBadge';
import { StatusBadge } from '../common/StatusBadge';
import { formatDistance, getSeverityColor } from '../../lib/geo';

const RADIUS_OPTIONS = [1, 2, 5, 10, 25];

export const NearbyComplaintsPanel = ({
  userLocation,
  locationLoading,
  locationError,
  radiusKm,
  onRadiusChange,
  onDetectLocation,
  nearbyComplaints = [],
  totalInRadius = 0,
  loading = false,
  error = '',
  onSelectOnMap,
  onOpenDetails
}) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 border border-teal-200 flex items-center justify-center">
            <Navigation className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-navy-950">Nearby Complaints</h3>
            <p className="text-[11px] text-slate-500">
              {userLocation
                ? `${totalInRadius} issue${totalInRadius === 1 ? '' : 's'} within ${radiusKm} km of you`
                : 'Spot repeated issues around your location'}
            </p>
          </div>
        </div>

        <select
          value={radiusKm}
          onChange={(e) => onRadiusChange(Number(e.target.value))}
          aria-label="Nearby search radius"
          className="text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={r} value={r}>
              Within {r} km
            </option>
          ))}
        </select>
      </div>

      {/* Body */}
      <div className="p-4 flex-1">
        {!userLocation ? (
          <div className="text-center py-6 px-3 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Enable GPS to find nearby issues
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                We use your browser&apos;s location to calculate exact distances and highlight repeat problems in your neighborhood.
              </p>
            </div>
            {locationError && (
              <div className="text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>{locationError}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={locationLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
            >
              {locationLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{locationLoading ? 'Detecting GPS...' : 'Use My Current Location'}</span>
            </button>
          </div>
        ) : loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
            <span className="text-xs font-medium">Scanning nearby reports...</span>
          </div>
        ) : error ? (
          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : nearbyComplaints.length === 0 ? (
          <div className="text-center py-7 px-3 space-y-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <MapPin className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              No matching issues within {radiusKm} km
            </p>
            <p className="text-xs text-slate-500">
              Try expanding the search radius or clearing category/severity filters.
            </p>
            <button
              type="button"
              onClick={() => onRadiusChange(Math.min(25, radiusKm === 25 ? 25 : 25))}
              className="mt-1 text-xs font-bold text-teal-600 hover:text-teal-700"
            >
              Expand to 25 km
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {nearbyComplaints.map((item) => {
              const color = getSeverityColor(item.priority);
              const dist = item.distanceText || formatDistance(item.distanceKm);
              return (
                <div
                  key={item.id}
                  onClick={() => onSelectOnMap?.(item)}
                  className="group p-3 rounded-2xl border border-slate-200/80 hover:border-teal-300 bg-slate-50/40 hover:bg-teal-50/30 transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-white shadow-xs"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 group-hover:text-navy-950 truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 flex-shrink-0 text-slate-400" />
                          <span className="truncate">{item.location}</span>
                        </p>
                      </div>
                    </div>
                    {dist && (
                      <span className="flex-shrink-0 text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full font-mono">
                        {dist}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 pl-5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <PriorityBadge priority={item.priority} size="xs" />
                      <StatusBadge status={item.status} size="xs" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDetails?.(item);
                      }}
                      className="text-[11px] font-bold text-brand-600 hover:text-brand-800 inline-flex items-center gap-0.5 flex-shrink-0"
                    >
                      <span>Ticket</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
