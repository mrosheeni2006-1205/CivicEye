import { useCallback, useState } from 'react';

const GEOLOCATION_ERROR_MESSAGES = {
  1: 'Location permission was denied. Enable location access in your browser settings or pick a point manually on the map.',
  2: 'Your GPS position is currently unavailable. Check device location services or select a point on the map.',
  3: 'Location request timed out. Please try again or pick a location manually on the map.'
};

export const useGeolocation = () => {
  const [position, setPosition] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'granted' | 'denied' | 'unavailable' | 'error'

  const detectLocation = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const message = 'Geolocation is not supported by your browser. Select your complaint location manually on the map.';
        setStatus('unavailable');
        setError(message);
        setLoading(false);
        resolve({ ok: false, error: message, code: 'UNSUPPORTED' });
        return;
      }

      setLoading(true);
      setStatus('loading');
      setError('');

      navigator.geolocation.getCurrentPosition(
        (geoPos) => {
          const nextPosition = {
            lat: Number(geoPos.coords.latitude.toFixed(6)),
            lng: Number(geoPos.coords.longitude.toFixed(6)),
            accuracy: Math.round(geoPos.coords.accuracy || 0),
            timestamp: geoPos.timestamp
          };
          setPosition(nextPosition);
          setStatus('granted');
          setError('');
          setLoading(false);
          resolve({ ok: true, position: nextPosition });
        },
        (geoError) => {
          const message =
            GEOLOCATION_ERROR_MESSAGES[geoError.code] ||
            'Unable to detect your current location. You can still select a location manually on the map.';
          setStatus(
            geoError.code === 1
              ? 'denied'
              : geoError.code === 2
              ? 'unavailable'
              : 'error'
          );
          setError(message);
          setLoading(false);
          resolve({ ok: false, error: message, code: geoError.code });
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
          ...options
        }
      );
    });
  }, []);

  const clearLocation = useCallback(() => {
    setPosition(null);
    setError('');
    setStatus('idle');
    setLoading(false);
  }, []);

  return {
    position,
    loading,
    error,
    status,
    permissionDenied: status === 'denied',
    detectLocation,
    clearLocation
  };
};
