import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, Loader2, MousePointerClick } from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  getSeverityColor,
  isValidCoordinates
} from '../../lib/geo';
import {
  createPickerMarkerIcon,
  createUserLocationIcon,
  MAP_TILE_LAYERS
} from './leafletHelpers';

export const LocationPickerMap = ({
  latitude,
  longitude,
  accuracy = null,
  userLocation = null,
  nearbyComplaints = [],
  onSelectPosition,
  onRequestLocation,
  locationLoading = false,
  reverseGeocoding = false
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const userMarkerRef = useRef(null);
  const nearbyLayerRef = useRef(null);
  const onSelectPositionRef = useRef(onSelectPosition);
  const lastCenteredRef = useRef('');

  useEffect(() => {
    onSelectPositionRef.current = onSelectPosition;
  }, [onSelectPosition]);

  // Initialize picker map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = isValidCoordinates(latitude, longitude)
      ? Number(latitude)
      : DEFAULT_MAP_CENTER.lat;
    const initialLng = isValidCoordinates(latitude, longitude)
      ? Number(longitude)
      : DEFAULT_MAP_CENTER.lng;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: false,
      scrollWheelZoom: true
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer(MAP_TILE_LAYERS.Standard.url, {
      attribution: MAP_TILE_LAYERS.Standard.attribution,
      maxZoom: MAP_TILE_LAYERS.Standard.maxZoom
    }).addTo(map);

    nearbyLayerRef.current = L.layerGroup().addTo(map);

    const marker = L.marker([initialLat, initialLng], {
      draggable: true,
      icon: createPickerMarkerIcon(),
      title: 'Drag to adjust issue location'
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onSelectPositionRef.current?.(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6)),
        'map-drag'
      );
    });

    map.on('click', (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      onSelectPositionRef.current?.(lat, lng, 'map-click');
    });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      accuracyCircleRef.current = null;
      userMarkerRef.current = null;
      nearbyLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync marker position & accuracy circle when props change
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    if (!isValidCoordinates(latitude, longitude)) return;

    const lat = Number(latitude);
    const lng = Number(longitude);
    marker.setLatLng([lat, lng]);

    if (accuracyCircleRef.current) {
      map.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }

    if (accuracy && accuracy > 10) {
      accuracyCircleRef.current = L.circle([lat, lng], {
        radius: Math.min(accuracy, 1000),
        color: '#0D9488',
        weight: 1,
        fillColor: '#14B8A6',
        fillOpacity: 0.14,
        interactive: false
      }).addTo(map);
    }

    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const currentCenter = map.getCenter();
    const movedFar =
      Math.abs(currentCenter.lat - lat) > 0.01 ||
      Math.abs(currentCenter.lng - lng) > 0.01;

    if (lastCenteredRef.current !== key && movedFar) {
      lastCenteredRef.current = key;
      map.flyTo([lat, lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
    } else {
      lastCenteredRef.current = key;
    }
  }, [latitude, longitude, accuracy]);

  // Show user GPS blue/teal dot separately if user dragged picker away from GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    if (userLocation && isValidCoordinates(userLocation.lat, userLocation.lng)) {
      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
        icon: createUserLocationIcon(),
        interactive: true,
        zIndexOffset: 500
      })
        .bindTooltip('Your GPS Position', { direction: 'top' })
        .addTo(map);
    }
  }, [userLocation]);

  // Show nearby existing complaints as subtle context markers
  useEffect(() => {
    const group = nearbyLayerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const item of nearbyComplaints) {
      if (!isValidCoordinates(item.latitude, item.longitude)) continue;
      const color = getSeverityColor(item.priority);
      const circle = L.circleMarker([Number(item.latitude), Number(item.longitude)], {
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: color.hex,
        fillOpacity: 0.85
      });
      circle.bindTooltip(
        `<div style="font-size:11px;line-height:1.3;">
          <strong>${item.title}</strong><br/>
          <span>${item.category} &middot; ${item.status}${item.distanceText ? ` &middot; ${item.distanceText}` : ''}</span>
        </div>`,
        { direction: 'top' }
      );
      circle.addTo(group);
    }
  }, [nearbyComplaints]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs">
      <div ref={containerRef} className="w-full h-72 sm:h-80 z-0" />

      {/* Helper hint */}
      <div className="absolute top-3 left-3 z-[420] bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm text-[11px] font-semibold text-navy-900 flex items-center gap-1.5 max-w-[75%]">
        <MousePointerClick className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
        <span className="truncate">Click map or drag pin to set exact spot</span>
      </div>

      {/* Reverse geocode loading badge */}
      {reverseGeocoding && (
        <div className="absolute bottom-3 left-3 z-[420] bg-navy-950/90 text-white px-3 py-1.5 rounded-xl shadow-md text-[11px] font-semibold flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin text-teal-300" />
          <span>Detecting street address...</span>
        </div>
      )}

      {/* Locate me floating button */}
      <button
        type="button"
        onClick={onRequestLocation}
        disabled={locationLoading}
        title="Snap pin to my current GPS location"
        aria-label="Snap pin to my current GPS location"
        className="absolute bottom-3 right-3 z-[420] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-teal-50 text-navy-900 border border-slate-200 shadow-md text-[11px] font-bold transition-colors disabled:opacity-60"
      >
        {locationLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
        ) : (
          <Crosshair className="w-3.5 h-3.5 text-teal-600" />
        )}
        <span>{locationLoading ? 'Locating...' : 'My GPS'}</span>
      </button>
    </div>
  );
};
