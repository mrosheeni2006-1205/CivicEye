import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  Crosshair,
  Maximize2,
  Loader2,
  Flame,
  Layers,
  Map as MapIcon
} from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  getSeverityColor,
  isValidCoordinates,
  SEVERITY_MAP_COLORS
} from '../../lib/geo';
import {
  createClusterIcon,
  createComplaintPopupHtml,
  createHeatmapLayer,
  createSeverityMarkerIcon,
  createUserLocationIcon,
  MAP_TILE_LAYERS
} from './leafletHelpers';

export const CivicIssueMap = ({
  complaints = [],
  hotspots = [],
  userLocation = null,
  nearMeActive = false,
  nearMeRadiusKm = 5,
  locationLoading = false,
  viewMode = 'Clusters', // 'Markers' | 'Clusters' | 'Heatmap'
  onViewModeChange,
  baseLayer = 'Standard', // 'Standard' | 'Light' | 'Satellite'
  onBaseLayerChange,
  showHotspots = true,
  onToggleHotspots,
  focusTarget = null, // { lat, lng, zoom, complaintId, ts }
  onSelectComplaint,
  onRequestLocation,
  loading = false
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const clusterLayerRef = useRef(null);
  const heatmapLayerRef = useRef(null);
  const hotspotLayerRef = useRef(null);
  const userLayerRef = useRef(null);
  const markerByIdRef = useRef(new Map());
  const hasFittedOnceRef = useRef(false);
  const onSelectComplaintRef = useRef(onSelectComplaint);
  const complaintsRef = useRef(complaints);

  useEffect(() => {
    onSelectComplaintRef.current = onSelectComplaint;
  }, [onSelectComplaint]);

  useEffect(() => {
    complaintsRef.current = complaints;
  }, [complaints]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: 12,
      zoomControl: false,
      scrollWheelZoom: true
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    const tileConfig = MAP_TILE_LAYERS[baseLayer] || MAP_TILE_LAYERS.Standard;
    tileLayerRef.current = L.tileLayer(tileConfig.url, {
      attribution: tileConfig.attribution,
      maxZoom: tileConfig.maxZoom
    }).addTo(map);

    markersLayerRef.current = L.layerGroup();
    clusterLayerRef.current = new MarkerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
      iconCreateFunction: createClusterIcon
    });
    hotspotLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    heatmapLayerRef.current = createHeatmapLayer([]);

    // Delegate popup "Full Ticket" button clicks safely
    const handlePopupClick = (e) => {
      const target = e.target;
      if (target && target.dataset && target.dataset.complaintId) {
        const id = target.dataset.complaintId;
        const found = complaintsRef.current.find((item) => item.id === id);
        if (found) onSelectComplaintRef.current?.(found);
      }
    };
    map.getContainer().addEventListener('click', handlePopupClick);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      map.getContainer().removeEventListener('click', handlePopupClick);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      clusterLayerRef.current = null;
      heatmapLayerRef.current = null;
      hotspotLayerRef.current = null;
      userLayerRef.current = null;
      markerByIdRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const config = MAP_TILE_LAYERS[baseLayer] || MAP_TILE_LAYERS.Standard;
    tileLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: config.maxZoom
    }).addTo(map);
  }, [baseLayer]);

  // Render complaint markers, clusters, and heatmap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markersGroup = markersLayerRef.current;
    const clusterGroup = clusterLayerRef.current;
    const heatmapLayer = heatmapLayerRef.current;

    markersGroup.clearLayers();
    clusterGroup.clearLayers();
    markerByIdRef.current.clear();

    const validComplaints = complaints.filter((item) =>
      isValidCoordinates(item.latitude, item.longitude)
    );

    const buildMarker = (item) => {
      const marker = L.marker([Number(item.latitude), Number(item.longitude)], {
        icon: createSeverityMarkerIcon(item.priority),
        priority: item.priority,
        title: item.title
      });
      marker.bindPopup(createComplaintPopupHtml(item), {
        maxWidth: 300,
        minWidth: 250,
        className: 'civiceye-leaflet-popup'
      });
      return marker;
    };

    if (viewMode === 'Markers') {
      for (const item of validComplaints) {
        const marker = buildMarker(item);
        marker.addTo(markersGroup);
        markerByIdRef.current.set(item.id, marker);
      }
    } else if (viewMode === 'Clusters') {
      for (const item of validComplaints) {
        const marker = buildMarker(item);
        clusterGroup.addLayer(marker);
        markerByIdRef.current.set(item.id, marker);
      }
    } else {
      // Heatmap mode: subtle circle markers so users can still click individual spots
      for (const item of validComplaints) {
        const color = getSeverityColor(item.priority);
        const dot = L.circleMarker([Number(item.latitude), Number(item.longitude)], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: color.hex,
          fillOpacity: 0.9
        });
        dot.bindPopup(createComplaintPopupHtml(item), {
          maxWidth: 300,
          minWidth: 250,
          className: 'civiceye-leaflet-popup'
        });
        dot.addTo(markersGroup);
        markerByIdRef.current.set(item.id, dot);
      }
    }

    heatmapLayer.setItems(validComplaints);

    if (map.hasLayer(markersGroup)) map.removeLayer(markersGroup);
    if (map.hasLayer(clusterGroup)) map.removeLayer(clusterGroup);
    if (map.hasLayer(heatmapLayer)) map.removeLayer(heatmapLayer);

    if (viewMode === 'Markers') {
      markersGroup.addTo(map);
    } else if (viewMode === 'Clusters') {
      clusterGroup.addTo(map);
    } else {
      heatmapLayer.addTo(map);
      markersGroup.addTo(map);
    }

    // Fit bounds automatically on initial data load
    if (!hasFittedOnceRef.current && validComplaints.length > 0) {
      hasFittedOnceRef.current = true;
      const bounds = L.latLngBounds(
        validComplaints.map((c) => [Number(c.latitude), Number(c.longitude)])
      );
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
    }
  }, [complaints, viewMode]);

  // Render hotspot zone overlays
  useEffect(() => {
    const hotspotGroup = hotspotLayerRef.current;
    if (!hotspotGroup) return;
    hotspotGroup.clearLayers();

    if (!showHotspots) return;

    for (const spot of hotspots) {
      if (!isValidCoordinates(spot.latitude, spot.longitude)) continue;
      const color = getSeverityColor(spot.maxSeverity);
      const circle = L.circle([spot.latitude, spot.longitude], {
        radius: spot.radiusMeters || 320,
        color: color.hex,
        weight: 2,
        dashArray: '6 5',
        fillColor: color.hex,
        fillOpacity: viewMode === 'Heatmap' ? 0.08 : 0.14
      });
      circle.bindTooltip(
        `<div style="font-size:11px;line-height:1.35;">
          <strong style="color:#0F2744;">${spot.id} Hotspot &middot; ${spot.count} reports</strong><br/>
          <span>Peak: ${spot.maxSeverity} &middot; Top: ${spot.topCategory}</span>
        </div>`,
        { sticky: true, direction: 'top' }
      );
      circle.addTo(hotspotGroup);
    }
  }, [hotspots, showHotspots, viewMode]);

  // Render user GPS marker + optional radius ring
  useEffect(() => {
    const userGroup = userLayerRef.current;
    if (!userGroup) return;
    userGroup.clearLayers();

    if (!userLocation || !isValidCoordinates(userLocation.lat, userLocation.lng)) return;

    if (userLocation.accuracy && userLocation.accuracy > 10) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: Math.min(userLocation.accuracy, 1500),
        color: '#0D9488',
        weight: 1,
        fillColor: '#14B8A6',
        fillOpacity: 0.12,
        interactive: false
      }).addTo(userGroup);
    }

    if (nearMeActive) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: nearMeRadiusKm * 1000,
        color: '#0F2744',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#14B8A6',
        fillOpacity: 0.06,
        interactive: false
      }).addTo(userGroup);
    }

    const userMarker = L.marker([userLocation.lat, userLocation.lng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 1000
    });
    userMarker.bindTooltip('Your Current GPS Location', { direction: 'top', offset: [0, -10] });
    userMarker.addTo(userGroup);
  }, [userLocation, nearMeActive, nearMeRadiusKm]);

  // Focus / fly to requested target (from Nearby, Hotspot, or ComplaintDetailsModal)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget || !isValidCoordinates(focusTarget.lat, focusTarget.lng)) return;

    map.flyTo([Number(focusTarget.lat), Number(focusTarget.lng)], focusTarget.zoom || 15, {
      duration: 0.7
    });

    if (focusTarget.complaintId) {
      const openTargetPopup = () => {
        const marker = markerByIdRef.current.get(focusTarget.complaintId);
        if (!marker) return;
        if (viewMode === 'Clusters' && clusterLayerRef.current?.zoomToShowLayer) {
          clusterLayerRef.current.zoomToShowLayer(marker, () => {
            marker.openPopup();
          });
        } else {
          marker.openPopup();
        }
      };
      const timer = setTimeout(openTargetPopup, 750);
      return () => clearTimeout(timer);
    }
  }, [focusTarget, viewMode]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const points = complaints
      .filter((item) => isValidCoordinates(item.latitude, item.longitude))
      .map((item) => [Number(item.latitude), Number(item.longitude)]);
    if (userLocation && isValidCoordinates(userLocation.lat, userLocation.lng)) {
      points.push([userLocation.lat, userLocation.lng]);
    }
    if (points.length === 0) {
      map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 12);
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-navy-950 tracking-wide uppercase">
            OpenStreetMap Live GIS
          </span>
          <span className="text-[11px] text-slate-500 hidden md:inline">
            • {complaints.length} geotagged issue{complaints.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Visualization Mode */}
          <div className="bg-white p-1 rounded-xl border border-slate-200 flex items-center gap-0.5 shadow-xs">
            {['Clusters', 'Markers', 'Heatmap'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onViewModeChange?.(mode)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Hotspot Rings Toggle */}
          <button
            type="button"
            onClick={onToggleHotspots}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors ${
              showHotspots
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Toggle hotspot cluster zones"
          >
            <Flame className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Hotspots</span>
          </button>

          {/* Base Layer Switch */}
          <div className="relative inline-flex items-center">
            <Layers className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <select
              value={baseLayer}
              onChange={(e) => onBaseLayerChange?.(e.target.value)}
              aria-label="Map tile layer"
              className="pl-7 pr-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-white text-slate-700 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
            >
              {Object.entries(MAP_TILE_LAYERS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[420px] sm:h-[500px] lg:h-[540px] w-full bg-slate-100">
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[450] bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-md border border-slate-200 flex items-center gap-2 text-xs font-semibold text-navy-900">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
            <span>Updating map data...</span>
          </div>
        )}

        {/* Quick Floating Actions (Locate Me & Fit All) */}
        <div className="absolute top-24 right-2.5 z-[450] flex flex-col gap-2">
          <button
            type="button"
            onClick={onRequestLocation}
            disabled={locationLoading}
            title="Center on my current GPS location"
            aria-label="Center on my current GPS location"
            className="w-8 h-8 rounded-lg bg-white hover:bg-teal-50 text-navy-900 border border-slate-300 shadow-sm flex items-center justify-center transition-colors disabled:opacity-60"
          >
            {locationLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            ) : (
              <Crosshair className="w-4 h-4 text-teal-600" />
            )}
          </button>

          <button
            type="button"
            onClick={handleFitAll}
            title="Fit all visible issues"
            aria-label="Fit all visible issues"
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-navy-900 border border-slate-300 shadow-sm flex items-center justify-center transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Empty overlay if filters match zero complaints */}
        {!loading && complaints.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[420] p-4">
            <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl px-5 py-4 shadow-lg text-center max-w-xs">
              <MapIcon className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
              <p className="text-xs font-bold text-slate-800">No complaints match your filters</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Adjust category, severity, status, or expand the distance radius.
              </p>
            </div>
          </div>
        )}

        {/* Severity Legend */}
        <div className="absolute bottom-3 right-3 z-[450] bg-white/95 backdrop-blur-md px-3 py-2 rounded-2xl shadow-md border border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[90%]">
          {Object.entries(SEVERITY_MAP_COLORS).map(([severity, cfg]) => (
            <div key={severity} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <span
                className="w-2.5 h-2.5 rounded-full ring-2 ring-white shadow-xs"
                style={{ backgroundColor: cfg.hex }}
              />
              <span>{severity}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
