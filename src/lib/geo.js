export const EARTH_RADIUS_KM = 6371;

export const SEVERITY_MAP_COLORS = {
  Critical: {
    hex: '#EF4444',
    darkHex: '#B91C1C',
    ringHex: 'rgba(239, 68, 68, 0.25)',
    label: 'Critical',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500'
  },
  High: {
    hex: '#F97316',
    darkHex: '#C2410C',
    ringHex: 'rgba(249, 115, 22, 0.25)',
    label: 'High',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotClass: 'bg-orange-500'
  },
  Medium: {
    hex: '#EAB308',
    darkHex: '#A16207',
    ringHex: 'rgba(234, 179, 8, 0.28)',
    label: 'Medium',
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    dotClass: 'bg-yellow-500'
  },
  Low: {
    hex: '#22C55E',
    darkHex: '#15803D',
    ringHex: 'rgba(34, 197, 94, 0.25)',
    label: 'Low',
    badgeClass: 'bg-green-50 text-green-700 border-green-200',
    dotClass: 'bg-green-500'
  }
};

export const SEVERITY_RANK = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4
};

export const SEVERITY_WEIGHTS = {
  Low: 0.35,
  Medium: 0.55,
  High: 0.78,
  Critical: 1.0
};

export const DEFAULT_MAP_CENTER = {
  lat: 37.7749,
  lng: -122.4194
};

export const getSeverityColor = (priority) =>
  SEVERITY_MAP_COLORS[priority] || SEVERITY_MAP_COLORS.Medium;

export const parseCoordinate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(numeric) ? numeric : null;
};

export const isValidCoordinates = (lat, lng) => {
  const parsedLat = parseCoordinate(lat);
  const parsedLng = parseCoordinate(lng);
  if (parsedLat === null || parsedLng === null) return false;
  return parsedLat >= -90 && parsedLat <= 90 && parsedLng >= -180 && parsedLng <= 180;
};

export const toRadians = (degrees) => (degrees * Math.PI) / 180;

export const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (!isValidCoordinates(lat1, lng1) || !isValidCoordinates(lat2, lng2)) {
    return null;
  }
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

export const formatDistance = (distanceKm) => {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return '';
  }
  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10);
    return `${meters} m`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} km`;
  }
  return `${Math.round(distanceKm)} km`;
};

export const formatCoordinates = (lat, lng, precision = 5) => {
  if (!isValidCoordinates(lat, lng)) return 'Coordinates unavailable';
  return `${Number(lat).toFixed(precision)}, ${Number(lng).toFixed(precision)}`;
};

/**
 * Spatial hotspot clustering using Haversine proximity.
 * Groups complaints within `radiusKm` of a cluster centroid and returns
 * hotspots with at least `minCount` complaints, sorted by severity score.
 */
export const computeHotspots = (complaints, { radiusKm = 1.2, minCount = 2 } = {}) => {
  const valid = complaints.filter((item) => isValidCoordinates(item.latitude, item.longitude));
  const visited = new Set();
  const clusters = [];

  for (const seed of valid) {
    if (visited.has(seed.id)) continue;

    // BFS expansion so chained nearby complaints form one hotspot zone
    const queue = [seed];
    const members = [];
    visited.add(seed.id);

    while (queue.length > 0) {
      const current = queue.shift();
      members.push(current);

      for (const candidate of valid) {
        if (visited.has(candidate.id)) continue;
        const dist = haversineDistanceKm(
          current.latitude,
          current.longitude,
          candidate.latitude,
          candidate.longitude
        );
        if (dist !== null && dist <= radiusKm) {
          visited.add(candidate.id);
          queue.push(candidate);
        }
      }
    }

    if (members.length < minCount) continue;

    const avgLat = members.reduce((sum, item) => sum + Number(item.latitude), 0) / members.length;
    const avgLng = members.reduce((sum, item) => sum + Number(item.longitude), 0) / members.length;

    const maxMemberDistKm = members.reduce((maxDist, item) => {
      const d = haversineDistanceKm(avgLat, avgLng, item.latitude, item.longitude) || 0;
      return Math.max(maxDist, d);
    }, 0);

    const categoryCounts = {};
    const statusCounts = {};
    let maxSeverity = 'Low';
    let severityScore = 0;
    let unresolvedCount = 0;

    for (const member of members) {
      categoryCounts[member.category] = (categoryCounts[member.category] || 0) + 1;
      statusCounts[member.status] = (statusCounts[member.status] || 0) + 1;
      if ((SEVERITY_RANK[member.priority] || 0) > (SEVERITY_RANK[maxSeverity] || 0)) {
        maxSeverity = member.priority;
      }
      severityScore += SEVERITY_RANK[member.priority] || 2;
      if (member.status !== 'Resolved') unresolvedCount += 1;
    }

    const topCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Other';
    const representative = members[0];

    clusters.push({
      id: `HS-${clusters.length + 1}`,
      latitude: Number(avgLat.toFixed(6)),
      longitude: Number(avgLng.toFixed(6)),
      count: members.length,
      unresolvedCount,
      radiusMeters: Math.max(220, Math.round(maxMemberDistKm * 1000) + 180),
      maxSeverity,
      severityScore,
      topCategory,
      categoryCounts,
      statusCounts,
      locationLabel: representative.location || formatCoordinates(avgLat, avgLng, 4),
      complaintIds: members.map((m) => m.id)
    });
  }

  return clusters.sort((a, b) => b.severityScore - a.severityScore || b.count - a.count);
};

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
