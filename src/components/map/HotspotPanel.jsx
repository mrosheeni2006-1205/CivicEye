import React from 'react';
import { Flame, MapPin, AlertTriangle, Loader2, ArrowUpRight } from 'lucide-react';
import { getSeverityColor } from '../../lib/geo';

export const HotspotPanel = ({
  hotspots = [],
  totalFlaggedComplaints = 0,
  loading = false,
  onInspectHotspot,
  onToggleHeatmap,
  isHeatmapActive = false
}) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-navy-950">Issue Hotspots</h3>
            <p className="text-[11px] text-slate-500">
              {hotspots.length > 0
                ? `${hotspots.length} zone${hotspots.length === 1 ? '' : 's'} covering ${totalFlaggedComplaints} complaints`
                : 'Spatial density clusters needing attention'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleHeatmap}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
            isHeatmapActive
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          {isHeatmapActive ? 'Heatmap On' : 'Show Heatmap'}
        </button>
      </div>

      {/* Body */}
      <div className="p-4 flex-1">
        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
            <span className="text-xs font-medium">Analyzing spatial clusters...</span>
          </div>
        ) : hotspots.length === 0 ? (
          <div className="text-center py-7 px-3 space-y-2">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Flame className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">No high-density hotspots</p>
            <p className="text-xs text-slate-500">
              Hotspots appear automatically when 2 or more complaints are reported within 1.2 km.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {hotspots.map((spot) => {
              const color = getSeverityColor(spot.maxSeverity);
              return (
                <div
                  key={spot.id}
                  onClick={() => onInspectHotspot?.(spot)}
                  className="p-3.5 rounded-2xl border border-slate-200/80 hover:border-rose-300 bg-slate-50/40 hover:bg-rose-50/25 transition-all cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-navy-900 text-white">
                          {spot.id}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${color.badgeClass}`}
                        >
                          {spot.maxSeverity} Peak
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 mt-1.5 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-rose-500 flex-shrink-0" />
                        <span className="truncate">{spot.locationLabel}</span>
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl font-extrabold text-sm text-white shadow-xs"
                        style={{ backgroundColor: color.hex }}
                      >
                        {spot.count}
                      </span>
                      <p className="text-[10px] text-slate-500 font-medium mt-0.5">reports</p>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 font-medium truncate flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0" />
                      <span>
                        Top: <strong className="text-slate-800">{spot.topCategory}</strong>
                        {spot.unresolvedCount > 0 ? ` · ${spot.unresolvedCount} open` : ' · All resolved'}
                      </span>
                    </span>
                    <span className="text-brand-600 font-bold inline-flex items-center gap-0.5 flex-shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <span>Zoom</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </span>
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
