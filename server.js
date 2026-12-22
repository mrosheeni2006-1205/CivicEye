import { createServer } from 'node:http';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { copyFile, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_COMPLAINTS } from './src/data/mockComplaints.js';
import { createComplaintRecord } from './src/data/complaintFactory.js';
import {
  computeHotspots,
  formatDistance,
  haversineDistanceKm,
  isValidCoordinates,
  parseCoordinate
} from './src/lib/geo.js';
import { detectPossibleDuplicates } from './src/lib/duplicateDetection.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DB_PATH = resolve(process.env.CIVICEYE_DB_PATH || resolve(ROOT, '.data', 'civiceye.json'));
const PORT = Number(process.env.API_PORT) || 3001;
const ADMIN_EMAIL = String(process.env.CIVICEYE_ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = String(process.env.CIVICEYE_ADMIN_PASSWORD || '');
const DEFAULT_DUPLICATE_RADIUS_METERS = 100;
const configuredDuplicateRadius = process.env.CIVICEYE_DUPLICATE_RADIUS_METERS;
const DUPLICATE_RADIUS_METERS = configuredDuplicateRadius === undefined
  ? DEFAULT_DUPLICATE_RADIUS_METERS
  : Number(configuredDuplicateRadius);
const MAX_BODY_BYTES = 15 * 1024 * 1024;
const sessions = new Map();
const reverseGeocodeCache = new Map();

if (!Number.isFinite(DUPLICATE_RADIUS_METERS) || DUPLICATE_RADIUS_METERS <= 0) {
  throw new Error('CIVICEYE_DUPLICATE_RADIUS_METERS must be a positive number.');
}
if (Boolean(ADMIN_EMAIL) !== Boolean(ADMIN_PASSWORD)) {
  throw new Error('Set both CIVICEYE_ADMIN_EMAIL and CIVICEYE_ADMIN_PASSWORD to enable admin review.');
}
if (ADMIN_PASSWORD && ADMIN_PASSWORD.length < 12) {
  throw new Error('CIVICEYE_ADMIN_PASSWORD must contain at least 12 characters.');
}

const DEFAULT_USER = {
  name: 'Alex Morgan',
  email: 'alex.morgan@civicmail.org',
  phone: '+1 (555) 234-5678',
  ward: 'Ward 7 - Metro Central',
  address: '742 Evergreen Terrace, Sector 4',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  joinDate: 'October 2023',
  citizenId: 'CIV-8921-OK',
  notificationPrefs: { email: true, sms: false, aiUpdates: true }
};

const VALID_STATUSES = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'];

const passwordHash = (password, salt) =>
  scryptSync(password, salt, 64).toString('hex');

const publicUser = ({ passwordHash: _hash, salt: _salt, ...user }) => user;

const sanitizeComplaint = (complaint, user) =>
  user
    ? complaint
    : {
      ...complaint,
      reporter: { name: complaint.reporter?.name || 'CivicEye Citizen' }
    };

const filterComplaints = (complaints, searchParams) => {
  const category = (searchParams.get('category') || '').trim();
  const priority = (searchParams.get('priority') || '').trim();
  const status = (searchParams.get('status') || '').trim();
  const query = (searchParams.get('search') || '').trim().toLowerCase();

  const lat = parseCoordinate(searchParams.get('lat'));
  const lng = parseCoordinate(searchParams.get('lng'));
  const hasOrigin = isValidCoordinates(lat, lng);
  const rawRadius = parseCoordinate(searchParams.get('radiusKm'));
  const radiusKm = rawRadius !== null && rawRadius > 0 ? Math.min(rawRadius, 500) : null;
  const sort = (searchParams.get('sort') || '').trim().toLowerCase();

  let results = complaints.filter((item) => {
    const matchesCategory = !category || category === 'All Categories' || item.category === category;
    const matchesPriority = !priority || priority === 'All Priorities' || item.priority === priority;
    const matchesStatus = !status || status === 'All Statuses' || item.status === status;
    const matchesSearch = !query ||
      String(item.title || '').toLowerCase().includes(query) ||
      String(item.id || '').toLowerCase().includes(query) ||
      String(item.location || '').toLowerCase().includes(query) ||
      String(item.category || '').toLowerCase().includes(query);

    return matchesCategory && matchesPriority && matchesStatus && matchesSearch;
  });

  if (hasOrigin) {
    results = results.map((item) => {
      const distanceKm = haversineDistanceKm(lat, lng, item.latitude, item.longitude);
      return {
        ...item,
        distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(3)) : null,
        distanceText: distanceKm !== null ? formatDistance(distanceKm) : ''
      };
    });

    if (radiusKm !== null) {
      results = results.filter((item) => item.distanceKm !== null && item.distanceKm <= radiusKm);
    }

    if (radiusKm !== null || sort === 'nearest') {
      results.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
  }

  return results;
};

const formatNominatimAddress = (data) => {
  const addr = data?.address || {};
  const street = [addr.house_number, addr.road || addr.pedestrian || addr.footway].filter(Boolean).join(' ');
  const area = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || '';
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
  const compact = [street, area, city].filter(Boolean).join(', ');
  return compact || data?.display_name || '';
};

const send = (response, status, payload) => {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(payload));
};

const serializeDuplicateMatch = ({
  matchedComplaint,
  distanceMeters,
  distanceText,
  categoryMatch,
  descriptionSimilarity,
  reason
}) => ({
  id: matchedComplaint.id,
  title: matchedComplaint.title,
  category: matchedComplaint.category,
  description: matchedComplaint.description,
  location: matchedComplaint.location,
  latitude: matchedComplaint.latitude,
  longitude: matchedComplaint.longitude,
  imageUrl: matchedComplaint.imageUrl || '',
  status: matchedComplaint.status,
  reportedDate: matchedComplaint.reportedDate,
  distanceMeters,
  distanceText,
  categoryMatch,
  descriptionSimilarity,
  reason
});

const readBody = (request) => new Promise((resolveBody, reject) => {
  let size = 0;
  const chunks = [];
  request.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      reject(Object.assign(new Error('Request body exceeds 15 MB'), { status: 413 }));
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on('end', () => {
    try {
      resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
    } catch {
      reject(Object.assign(new Error('Request body must be valid JSON'), { status: 400 }));
    }
  });
  request.on('error', reject);
});

let pendingSave = Promise.resolve();
const persist = () => {
  const snapshot = JSON.stringify(database, null, 2);
  pendingSave = pendingSave.catch(() => {}).then(async () => {
    const temporaryPath = `${DB_PATH}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, snapshot, 'utf8');
    await copyFile(temporaryPath, DB_PATH);
    await unlink(temporaryPath);
  });
  return pendingSave;
};

const initialize = async () => {
  await mkdir(dirname(DB_PATH), { recursive: true });
  let shouldPersist = false;
  try {
    database = JSON.parse(await readFile(DB_PATH, 'utf8'));
    if (!Array.isArray(database.users) || !Array.isArray(database.complaints)) {
      throw new Error('Stored database has an invalid shape');
    }
    if (!Array.isArray(database.duplicateFlags)) {
      database.duplicateFlags = [];
      shouldPersist = true;
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    database = {
      users: [],
      complaints: structuredClone(INITIAL_COMPLAINTS),
      duplicateFlags: []
    };
    shouldPersist = true;
  }

  if (!database.users.some((user) => user.email === DEFAULT_USER.email)) {
    const salt = randomBytes(16).toString('hex');
    database.users.push({
      ...DEFAULT_USER,
      role: 'citizen',
      salt,
      passwordHash: passwordHash('CitySafe2024!', salt)
    });
    shouldPersist = true;
  }

  for (const user of database.users) {
    if (!user.role) {
      user.role = 'citizen';
      shouldPersist = true;
    }
  }

  if (ADMIN_EMAIL) {
    let admin = database.users.find((user) => user.email.toLowerCase() === ADMIN_EMAIL);
    if (admin && admin.role !== 'admin') {
      throw new Error(
        'CIVICEYE_ADMIN_EMAIL is already used by a citizen account. Choose a separate admin email.'
      );
    }
    if (!admin) {
      admin = {
        ...DEFAULT_USER,
        name: 'CivicEye Administrator',
        email: ADMIN_EMAIL,
        phone: '',
        ward: 'Municipal Administration',
        address: '',
        citizenId: 'CIV-ADMIN',
        role: 'admin'
      };
      database.users.push(admin);
    }
    const salt = randomBytes(16).toString('hex');
    admin.salt = salt;
    admin.passwordHash = passwordHash(ADMIN_PASSWORD, salt);
    shouldPersist = true;
  }

  if (shouldPersist) await persist();
};

let database;

const getSessionUser = (request) => {
  const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const email = token && sessions.get(token);
  return email ? database.users.find((user) => user.email === email) : undefined;
};

const requireUser = (request, response) => {
  const user = getSessionUser(request);
  if (!user) send(response, 401, { error: 'Please sign in to continue.' });
  return user;
};

const requireAdmin = (request, response) => {
  const user = requireUser(request, response);
  if (!user) return null;
  if (!ADMIN_EMAIL || user.role !== 'admin' || user.email.toLowerCase() !== ADMIN_EMAIL) {
    send(response, 403, { error: 'Administrator access is required.' });
    return null;
  }
  return user;
};

const toAdminComplaint = (complaint) => complaint
  ? {
    id: complaint.id,
    title: complaint.title,
    category: complaint.category,
    description: complaint.description,
    location: complaint.location,
    latitude: complaint.latitude,
    longitude: complaint.longitude,
    imageUrl: complaint.imageUrl || '',
    status: complaint.status,
    reportedDate: complaint.reportedDate,
    reporter: { name: complaint.reporter?.name || 'CivicEye Citizen' }
  }
  : null;

const getDuplicateFlagDetails = (flag) => ({
  ...flag,
  complaint: toAdminComplaint(
    database.complaints.find((complaint) => complaint.id === flag.complaintId)
  ),
  matchedComplaint: toAdminComplaint(
    database.complaints.find((complaint) => complaint.id === flag.matchedComplaintId)
  )
});

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const route = url.pathname;
    const method = request.method;

    if (method === 'GET' && route === '/api/health') {
      send(response, 200, { status: 'ok' });
      return;
    }

    if (method === 'POST' && route === '/api/auth/login') {
      const { email, password } = await readBody(request);
      const user = database.users.find((entry) => entry.email === String(email || '').trim().toLowerCase());
      const candidate = user ? Buffer.from(passwordHash(String(password || ''), user.salt), 'hex') : Buffer.alloc(64);
      const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
      if (!user || candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
        send(response, 401, { error: 'Email or password is incorrect.' });
        return;
      }
      const token = randomBytes(32).toString('hex');
      sessions.set(token, user.email);
      send(response, 200, { token, user: publicUser(user) });
      return;
    }

    if (method === 'POST' && route === '/api/auth/register') {
      const { name, email, password } = await readBody(request);
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!String(name || '').trim() || !/^\S+@\S+\.\S+$/.test(normalizedEmail) || String(password || '').length < 6) {
        send(response, 400, { error: 'Provide a name, valid email, and password with at least 6 characters.' });
        return;
      }
      if (database.users.some((user) => user.email === normalizedEmail)) {
        send(response, 409, { error: 'An account with this email already exists.' });
        return;
      }
      const salt = randomBytes(16).toString('hex');
      const user = {
        ...DEFAULT_USER,
        name: String(name).trim(),
        email: normalizedEmail,
        role: 'citizen',
        citizenId: `CIV-${Math.floor(1000 + Math.random() * 9000)}-NW`,
        joinDate: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        salt,
        passwordHash: passwordHash(String(password), salt)
      };
      database.users.push(user);
      await persist();
      const token = randomBytes(32).toString('hex');
      sessions.set(token, user.email);
      send(response, 201, { token, user: publicUser(user) });
      return;
    }

    if (method === 'GET' && route === '/api/auth/me') {
      const user = requireUser(request, response);
      if (user) send(response, 200, { user: publicUser(user) });
      return;
    }

    if (method === 'POST' && route === '/api/auth/logout') {
      const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      if (token) sessions.delete(token);
      send(response, 200, { status: 'ok' });
      return;
    }

    if (method === 'PUT' && route === '/api/auth/profile') {
      const user = requireUser(request, response);
      if (!user) return;
      const fields = await readBody(request);
      const name = fields.name === undefined ? user.name : String(fields.name).trim();
      const email = fields.email === undefined ? user.email : String(fields.email).trim().toLowerCase();
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
        send(response, 400, { error: 'Provide a name and a valid email address.' });
        return;
      }
      if (database.users.some((entry) => entry.email === email && entry !== user)) {
        send(response, 409, { error: 'That email address is already in use.' });
        return;
      }
      const previousEmail = user.email;
      user.name = name;
      user.email = email;
      for (const field of ['phone', 'ward', 'address', 'avatar', 'notificationPrefs']) {
        if (fields[field] !== undefined) user[field] = fields[field];
      }
      for (const [token, sessionEmail] of sessions) {
        if (sessionEmail === previousEmail) sessions.set(token, email);
      }
      for (const complaint of database.complaints) {
        if (complaint.reporter?.email === previousEmail) {
          complaint.reporter.email = email;
          complaint.reporter.name = name;
        }
      }
      await persist();
      send(response, 200, { user: publicUser(user) });
      return;
    }

    if (method === 'GET' && route === '/api/complaints') {
      const user = getSessionUser(request);
      const filtered = filterComplaints(database.complaints, url.searchParams);
      const complaints = filtered.map((complaint) => sanitizeComplaint(complaint, user));
      send(response, 200, { complaints, total: complaints.length });
      return;
    }

    if (method === 'GET' && route === '/api/complaints/nearby') {
      const user = getSessionUser(request);
      const lat = parseCoordinate(url.searchParams.get('lat'));
      const lng = parseCoordinate(url.searchParams.get('lng'));
      if (!isValidCoordinates(lat, lng)) {
        send(response, 400, { error: 'Valid latitude and longitude query parameters are required.' });
        return;
      }

      const rawRadius = parseCoordinate(url.searchParams.get('radiusKm'));
      const radiusKm = rawRadius !== null && rawRadius > 0 ? Math.min(rawRadius, 500) : 5;
      const rawLimit = Number.parseInt(url.searchParams.get('limit') || '25', 10);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 25;

      const nearbyParams = new URLSearchParams(url.searchParams);
      nearbyParams.set('radiusKm', String(radiusKm));
      nearbyParams.set('sort', 'nearest');

      const allNearby = filterComplaints(database.complaints, nearbyParams);
      const complaints = allNearby
        .slice(0, limit)
        .map((complaint) => sanitizeComplaint(complaint, user));

      send(response, 200, {
        origin: { lat, lng, radiusKm },
        totalInRadius: allNearby.length,
        complaints
      });
      return;
    }

    if (method === 'GET' && route === '/api/complaints/hotspots') {
      const rawRadius = parseCoordinate(url.searchParams.get('radiusKm'));
      const radiusKm = rawRadius !== null && rawRadius > 0 ? Math.min(rawRadius, 25) : 1.2;
      const rawMinCount = Number.parseInt(url.searchParams.get('minCount') || '2', 10);
      const minCount = Number.isFinite(rawMinCount) && rawMinCount >= 2 ? Math.min(rawMinCount, 50) : 2;

      const filterParams = new URLSearchParams(url.searchParams);
      filterParams.delete('lat');
      filterParams.delete('lng');
      filterParams.delete('radiusKm');
      const filtered = filterComplaints(database.complaints, filterParams);
      const hotspots = computeHotspots(filtered, { radiusKm, minCount });
      const totalFlaggedComplaints = hotspots.reduce((sum, spot) => sum + spot.count, 0);

      send(response, 200, {
        hotspots,
        radiusKm,
        minCount,
        totalClusters: hotspots.length,
        totalFlaggedComplaints
      });
      return;
    }

    if (method === 'POST' && route === '/api/complaints/duplicates/check') {
      const user = requireUser(request, response);
      if (!user) return;
      const issue = await readBody(request);
      if (
        !String(issue.title || '').trim() ||
        !String(issue.description || '').trim() ||
        !String(issue.category || '').trim()
      ) {
        send(response, 400, { error: 'Title, category, and description are required.' });
        return;
      }
      if (!isValidCoordinates(issue.latitude, issue.longitude)) {
        send(response, 400, { error: 'Valid GPS coordinates are required to check for duplicates.' });
        return;
      }
      const matches = detectPossibleDuplicates(issue, database.complaints, {
        radiusMeters: DUPLICATE_RADIUS_METERS
      }).map(serializeDuplicateMatch);
      send(response, 200, {
        radiusMeters: DUPLICATE_RADIUS_METERS,
        possibleDuplicates: matches
      });
      return;
    }

    if (method === 'GET' && route === '/api/admin/duplicate-flags') {
      const user = requireAdmin(request, response);
      if (!user) return;
      const requestedStatus = (url.searchParams.get('status') || 'pending').trim().toLowerCase();
      const allowedStatuses = ['pending', 'confirmed', 'rejected'];
      if (requestedStatus !== 'all' && !allowedStatuses.includes(requestedStatus)) {
        send(response, 400, { error: 'Status must be pending, confirmed, rejected, or all.' });
        return;
      }
      const flags = database.duplicateFlags
        .filter((flag) => requestedStatus === 'all' || flag.status === requestedStatus)
        .map(getDuplicateFlagDetails);
      send(response, 200, { flags, total: flags.length });
      return;
    }

    const duplicateReviewMatch = route.match(/^\/api\/admin\/duplicate-flags\/([^/]+)$/);
    if (method === 'PATCH' && duplicateReviewMatch) {
      const user = requireAdmin(request, response);
      if (!user) return;
      const flag = database.duplicateFlags.find(
        (entry) => entry.id === decodeURIComponent(duplicateReviewMatch[1])
      );
      if (!flag) {
        send(response, 404, { error: 'Duplicate flag not found.' });
        return;
      }
      if (flag.status !== 'pending') {
        send(response, 409, { error: 'This duplicate match has already been reviewed.' });
        return;
      }
      const { decision, note = '' } = await readBody(request);
      if (!['confirmed', 'rejected'].includes(decision)) {
        send(response, 400, { error: 'Decision must be confirmed or rejected.' });
        return;
      }
      if (typeof note !== 'string' || note.length > 1000) {
        send(response, 400, { error: 'Review note must be 1000 characters or fewer.' });
        return;
      }

      const review = {
        decision,
        note: note.trim(),
        reviewedAt: new Date().toISOString(),
        reviewedBy: { name: user.name, email: user.email }
      };
      flag.status = decision;
      flag.reviewHistory = [...(flag.reviewHistory || []), review];
      await persist();
      send(response, 200, { flag: getDuplicateFlagDetails(flag) });
      return;
    }

    if (method === 'GET' && route === '/api/geocode/reverse') {
      const lat = parseCoordinate(url.searchParams.get('lat'));
      const lng = parseCoordinate(url.searchParams.get('lng'));
      if (!isValidCoordinates(lat, lng)) {
        send(response, 400, { error: 'Valid latitude and longitude query parameters are required.' });
        return;
      }

      const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      if (reverseGeocodeCache.has(cacheKey)) {
        send(response, 200, reverseGeocodeCache.get(cacheKey));
        return;
      }

      const fallbackPayload = {
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        displayName: null,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        source: 'coordinates'
      };

      try {
        const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
        const geoResponse = await fetch(nominatimUrl, {
          headers: {
            'User-Agent': 'CivicEye-SmartCity-Platform/1.0',
            'Accept-Language': 'en'
          },
          signal: AbortSignal.timeout(5000)
        });

        if (!geoResponse.ok) {
          send(response, 200, fallbackPayload);
          return;
        }

        const geoData = await geoResponse.json();
        const compactAddress = formatNominatimAddress(geoData);
        const result = {
          address: compactAddress || fallbackPayload.address,
          displayName: geoData.display_name || null,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          source: 'nominatim'
        };

        if (reverseGeocodeCache.size >= 500) {
          const oldestKey = reverseGeocodeCache.keys().next().value;
          reverseGeocodeCache.delete(oldestKey);
        }
        reverseGeocodeCache.set(cacheKey, result);
        send(response, 200, result);
        return;
      } catch {
        send(response, 200, fallbackPayload);
        return;
      }
    }

    if (method === 'POST' && route === '/api/complaints') {
      const user = requireUser(request, response);
      if (!user) return;
      const issue = await readBody(request);
      if (!String(issue.title || '').trim() || !String(issue.description || '').trim() || !String(issue.category || '').trim()) {
        send(response, 400, { error: 'Title, category, and description are required.' });
        return;
      }
      if (!isValidCoordinates(issue.latitude, issue.longitude)) {
        send(response, 400, { error: 'Valid GPS coordinates (latitude -90 to 90, longitude -180 to 180) are required.' });
        return;
      }
      const complaint = createComplaintRecord(issue, user);
      while (database.complaints.some((entry) => entry.id === complaint.id)) {
        complaint.id = `CE-${new Date().getFullYear()}-${Math.floor(8900 + Math.random() * 1000)}`;
      }
      const duplicateMatches = detectPossibleDuplicates(complaint, database.complaints, {
        radiusMeters: DUPLICATE_RADIUS_METERS
      });
      const duplicateFlags = duplicateMatches.map((match) => ({
        id: `DF-${randomUUID()}`,
        complaintId: complaint.id,
        matchedComplaintId: match.matchedComplaint.id,
        distanceMeters: match.distanceMeters,
        category: match.matchedComplaint.category,
        categoryMatch: match.categoryMatch,
        descriptionSimilarity: match.descriptionSimilarity,
        reason: match.reason,
        status: 'pending',
        createdAt: new Date().toISOString(),
        reviewHistory: []
      }));
      complaint.possibleDuplicate = duplicateFlags.length > 0;
      complaint.duplicateFlagIds = duplicateFlags.map((flag) => flag.id);
      complaint.aiAnalysis.duplicateDetected = complaint.possibleDuplicate;
      database.complaints.unshift(complaint);
      database.duplicateFlags.unshift(...duplicateFlags);
      await persist();
      send(response, 201, {
        complaint,
        possibleDuplicates: duplicateMatches.map(serializeDuplicateMatch)
      });
      return;
    }

    const statusMatch = route.match(/^\/api\/complaints\/([^/]+)\/status$/);
    if (method === 'PATCH' && statusMatch) {
      const user = requireUser(request, response);
      if (!user) return;
      const complaint = database.complaints.find((entry) => entry.id === decodeURIComponent(statusMatch[1]));
      if (!complaint) {
        send(response, 404, { error: 'Complaint not found.' });
        return;
      }
      const { status } = await readBody(request);
      if (!VALID_STATUSES.includes(status)) {
        send(response, 400, { error: 'Unknown complaint status.' });
        return;
      }
      const now = new Date();
      complaint.status = status;
      complaint.timeline.push({
        date: `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        status,
        note: `Status updated to ${status} by civic operations desk.`
      });
      await persist();
      send(response, 200, { complaint });
      return;
    }

    send(response, 404, { error: 'API route not found.' });
  } catch (error) {
    if (!response.headersSent && !response.destroyed) {
      const status = error.status || 500;
      if (status === 500) console.error('API request failed:', error);
      send(response, status, { error: status === 500 ? 'The server could not complete the request.' : error.message });
    }
  }
});

await initialize();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`CivicEye API listening on http://localhost:${PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
