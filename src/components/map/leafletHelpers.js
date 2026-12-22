import L from 'leaflet';
import {
  escapeHtml,
  formatDistance,
  getSeverityColor,
  isValidCoordinates,
  SEVERITY_WEIGHTS
} from '../../lib/geo';

export const MAP_TILE_LAYERS = {
  Standard: {
    label: 'Street Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19
  },
  Light: {
    label: 'Civic Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 19
  },
  Satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18
  }
};

export const createSeverityMarkerIcon = (priority, isSelected = false) => {
  const color = getSeverityColor(priority);
  const size = isSelected ? 38 : 30;
  const ring = isSelected ? `box-shadow: 0 0 0 4px ${color.ringHex}, 0 6px 16px rgba(15,39,68,0.35);` : 'filter: drop-shadow(0 3px 6px rgba(15,39,68,0.32));';

  const html = `
    <div class="civiceye-pin ${isSelected ? 'civiceye-pin--selected' : ''}" style="width:${size}px;height:${size}px;${isSelected ? 'border-radius:9999px;' : ''}${ring}">
      <svg viewBox="0 0 36 44" width="${size}" height="${Math.round(size * 1.22)}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M18 1.5C9.44 1.5 2.5 8.44 2.5 17C2.5 28.6 18 42.5 18 42.5C18 42.5 33.5 28.6 33.5 17C33.5 8.44 26.56 1.5 18 1.5Z" fill="${color.hex}" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="18" cy="17" r="6" fill="#FFFFFF" fill-opacity="0.96"/>
        <circle cx="18" cy="17" r="2.8" fill="${color.darkHex}"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'civiceye-marker-wrapper',
    html,
    iconSize: [size, Math.round(size * 1.22)],
    iconAnchor: [size / 2, Math.round(size * 1.18)],
    popupAnchor: [0, -Math.round(size * 1.05)]
  });
};

export const createPickerMarkerIcon = () => {
  const html = `
    <div class="civiceye-picker-pin" aria-hidden="true">
      <svg viewBox="0 0 40 50" width="38" height="48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 2C10.61 2 3 9.61 3 19C3 31.75 20 47 20 47C20 47 37 31.75 37 19C37 9.61 29.39 2 20 2Z" fill="#0F2744" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="20" cy="19" r="7.5" fill="#14B8A6" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="20" cy="19" r="2.6" fill="#FFFFFF"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'civiceye-marker-wrapper',
    html,
    iconSize: [38, 48],
    iconAnchor: [19, 46],
    popupAnchor: [0, -42]
  });
};

export const createUserLocationIcon = () =>
  L.divIcon({
    className: 'civiceye-user-marker',
    html: `
      <div class="civiceye-gps-dot">
        <span class="civiceye-gps-pulse"></span>
        <span class="civiceye-gps-core"></span>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12]
  });

export const createClusterIcon = (cluster) => {
  const count = cluster.getChildCount();
  const childMarkers = cluster.getAllChildMarkers();
  let highestSeverity = 'Low';
  const order = { Low: 1, Medium: 2, High: 3, Critical: 4 };

  for (const marker of childMarkers) {
    const p = marker.options?.priority;
    if ((order[p] || 0) > (order[highestSeverity] || 0)) {
      highestSeverity = p;
    }
  }

  const color = getSeverityColor(highestSeverity);
  const size = count >= 15 ? 50 : count >= 6 ? 44 : 38;

  return L.divIcon({
    className: 'civiceye-cluster-wrapper',
    html: `
      <div class="civiceye-cluster-badge" style="width:${size}px;height:${size}px;background:${color.hex};box-shadow:0 0 0 6px ${color.ringHex}, 0 6px 14px rgba(15,39,68,0.28);">
        <span>${count}</span>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

export const createComplaintPopupHtml = (complaint) => {
  const color = getSeverityColor(complaint.priority);
  const distanceLabel =
    complaint.distanceText ||
    (Number.isFinite(complaint.distanceKm) ? formatDistance(complaint.distanceKm) : '');

  const safeImageUrl =
    typeof complaint.imageUrl === 'string' &&
    (complaint.imageUrl.startsWith('http://') ||
      complaint.imageUrl.startsWith('https://') ||
      complaint.imageUrl.startsWith('data:image/'))
      ? complaint.imageUrl
      : '';

  const imageSection = safeImageUrl
    ? `<div class="civiceye-popup-img-wrap">
         <img src="${escapeHtml(safeImageUrl)}" alt="${escapeHtml(complaint.title)}" loading="lazy" />
         <span class="civiceye-popup-id">${escapeHtml(complaint.id)}</span>
         ${distanceLabel ? `<span class="civiceye-popup-dist">${escapeHtml(distanceLabel)} away</span>` : ''}
       </div>`
    : `<div class="civiceye-popup-meta-top">
         <span class="civiceye-popup-id-inline">${escapeHtml(complaint.id)}</span>
         ${distanceLabel ? `<span class="civiceye-popup-dist-inline">${escapeHtml(distanceLabel)} away</span>` : ''}
       </div>`;

  const statusTone =
    complaint.status === 'Resolved'
      ? 'background:#ECFDF5;color:#047857;border-color:#A7F3D0;'
      : complaint.status === 'In Progress'
      ? 'background:#EFF6FF;color:#1D4ED8;border-color:#BFDBFE;'
      : complaint.status === 'Assigned'
      ? 'background:#F0FDFA;color:#0F766E;border-color:#99F6E4;'
      : 'background:#F8FAFC;color:#334155;border-color:#CBD5E1;';

  return `
    <div class="civiceye-popup">
      ${imageSection}
      <div class="civiceye-popup-body">
        <div class="civiceye-popup-badges">
          <span class="civiceye-popup-chip" style="background:${color.ringHex};color:${color.darkHex};border-color:${color.hex};">
            ${escapeHtml(complaint.priority || 'Medium')}
          </span>
          <span class="civiceye-popup-chip" style="${statusTone}">
            ${escapeHtml(complaint.status || 'Submitted')}
          </span>
        </div>
        <h3 class="civiceye-popup-title">${escapeHtml(complaint.title)}</h3>
        <div class="civiceye-popup-row">
          <strong>Category:</strong> ${escapeHtml(complaint.category)}
        </div>
        <div class="civiceye-popup-row">
          <strong>Location:</strong> ${escapeHtml(complaint.location)}
        </div>
        <div class="civiceye-popup-row">
          <strong>Reported:</strong> ${escapeHtml(complaint.formattedDate || 'Recently')}
        </div>
        <div class="civiceye-popup-footer">
          <span class="civiceye-popup-coords">${Number(complaint.latitude).toFixed(4)}, ${Number(complaint.longitude).toFixed(4)}</span>
          <button type="button" class="civiceye-popup-btn" data-complaint-id="${escapeHtml(complaint.id)}">
            Full Ticket &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
};

/**
 * Lightweight, Vite-safe HTML5 Canvas Heatmap Layer for Leaflet.
 * Renders radial heat intensity weighted by complaint severity without
 * relying on global `window.L` plugins.
 */
export const createHeatmapLayer = (complaints = []) => {
  const HeatmapLayer = L.Layer.extend({
    initialize(items) {
      this._items = items || [];
      this._canvas = null;
    },

    setItems(items) {
      this._items = items || [];
      this._redraw();
    },

    onAdd(map) {
      this._map = map;
      const canvas = L.DomUtil.create('canvas', 'civiceye-heatmap-canvas');
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = '250';
      this._canvas = canvas;

      const pane = map.getPane('overlayPane');
      pane.appendChild(canvas);

      map.on('moveend zoomend resize', this._redraw, this);
      this._redraw();
    },

    onRemove(map) {
      map.off('moveend zoomend resize', this._redraw, this);
      if (this._canvas && this._canvas.parentNode) {
        this._canvas.parentNode.removeChild(this._canvas);
      }
      this._canvas = null;
      this._map = null;
    },

    _redraw() {
      if (!this._map || !this._canvas) return;
      const map = this._map;
      const size = map.getSize();
      const canvas = this._canvas;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(canvas, topLeft);

      canvas.width = size.x * dpr;
      canvas.height = size.y * dpr;
      canvas.style.width = `${size.x}px`;
      canvas.style.height = `${size.y}px`;

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.x, size.y);

      const zoom = map.getZoom();
      const radius = Math.max(28, Math.min(92, (zoom - 8) * 10 + 26));

      // Draw grayscale intensity field first
      const valid = this._items.filter((item) => isValidCoordinates(item.latitude, item.longitude));
      if (valid.length === 0) return;

      const offscreen = document.createElement('canvas');
      offscreen.width = size.x;
      offscreen.height = size.y;
      const offCtx = offscreen.getContext('2d');

      for (const item of valid) {
        const pt = map.latLngToContainerPoint([item.latitude, item.longitude]);
        if (pt.x < -radius || pt.y < -radius || pt.x > size.x + radius || pt.y > size.y + radius) {
          continue;
        }
        const weight = SEVERITY_WEIGHTS[item.priority] || 0.55;
        const grad = offCtx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius);
        grad.addColorStop(0, `rgba(0,0,0,${Math.min(0.85, weight * 0.72)})`);
        grad.addColorStop(0.55, `rgba(0,0,0,${weight * 0.34})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        offCtx.fillStyle = grad;
        offCtx.beginPath();
        offCtx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        offCtx.fill();
      }

      // Colorize alpha intensity into green -> yellow -> orange -> red palette
      const imageData = offCtx.getImageData(0, 0, size.x, size.y);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha === 0) continue;
        const t = alpha / 255;

        let r = 34;
        let g = 197;
        let b = 94;

        if (t < 0.33) {
          const k = t / 0.33;
          r = Math.round(20 + (234 - 20) * k);
          g = Math.round(184 + (179 - 184) * k);
          b = Math.round(166 + (8 - 166) * k);
        } else if (t < 0.66) {
          const k = (t - 0.33) / 0.33;
          r = Math.round(234 + (249 - 234) * k);
          g = Math.round(179 + (115 - 179) * k);
          b = Math.round(8 + (22 - 8) * k);
        } else {
          const k = (t - 0.66) / 0.34;
          r = Math.round(249 + (220 - 249) * k);
          g = Math.round(115 + (38 - 115) * k);
          b = Math.round(22 + (38 - 22) * k);
        }

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = Math.min(205, Math.round(t * 215));
      }

      offCtx.putImageData(imageData, 0, 0);
      ctx.drawImage(offscreen, 0, 0);
    }
  });

  return new HeatmapLayer(complaints);
};
