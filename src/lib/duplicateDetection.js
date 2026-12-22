import { formatDistance, haversineDistanceKm, isValidCoordinates } from './geo.js';

const DESCRIPTION_STOP_WORDS = new Set([
  'a', 'an', 'and', 'at', 'for', 'in', 'is', 'it', 'of', 'on', 'the', 'to', 'with'
]);

const descriptionTokens = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/[a-z0-9]+/g)
    ?.filter((token) => token.length > 1 && !DESCRIPTION_STOP_WORDS.has(token)) || [];

export const calculateDescriptionSimilarity = (first, second) => {
  const firstTokens = new Set(descriptionTokens(first));
  const secondTokens = new Set(descriptionTokens(second));
  if (firstTokens.size === 0 || secondTokens.size === 0) return 0;

  let sharedTokens = 0;
  for (const token of firstTokens) {
    if (secondTokens.has(token)) sharedTokens += 1;
  }

  return (2 * sharedTokens) / (firstTokens.size + secondTokens.size);
};

export const detectPossibleDuplicates = (
  complaint,
  existingComplaints,
  { radiusMeters = 100, minimumSimilarity = 0.3 } = {}
) => {
  if (!isValidCoordinates(complaint.latitude, complaint.longitude)) return [];

  const category = String(complaint.category || '').trim().toLowerCase();
  if (!category) return [];

  return existingComplaints
    .filter((candidate) =>
      String(candidate.status || '').toLowerCase() !== 'resolved' &&
      String(candidate.category || '').trim().toLowerCase() === category
    )
    .map((candidate) => {
      const distanceKm = haversineDistanceKm(
        complaint.latitude,
        complaint.longitude,
        candidate.latitude,
        candidate.longitude
      );
      if (distanceKm === null) return null;

      const distanceMeters = distanceKm * 1000;
      const descriptionSimilarity = calculateDescriptionSimilarity(
        complaint.description,
        candidate.description
      );
      if (distanceMeters > radiusMeters || descriptionSimilarity < minimumSimilarity) return null;

      return {
        matchedComplaint: candidate,
        distanceMeters: Number(distanceMeters.toFixed(1)),
        distanceText: formatDistance(distanceKm),
        categoryMatch: true,
        descriptionSimilarity: Number(descriptionSimilarity.toFixed(3)),
        reason: `Same category (${candidate.category}), ${formatDistance(distanceKm)} apart, and ${Math.round(descriptionSimilarity * 100)}% description similarity.`
      };
    })
    .filter(Boolean)
    .sort((first, second) =>
      first.distanceMeters - second.distanceMeters ||
      second.descriptionSimilarity - first.descriptionSimilarity
    );
};
