const API_BASE_URL = '/api';

export const getAuthToken = () =>
  localStorage.getItem('civic_eye_token') ||
  sessionStorage.getItem('civic_eye_token');

export const saveAuthToken = (token, remember = true) => {
  localStorage.removeItem('civic_eye_token');
  sessionStorage.removeItem('civic_eye_token');
  (remember ? localStorage : sessionStorage).setItem('civic_eye_token', token);
};

export const clearAuthToken = () => {
  localStorage.removeItem('civic_eye_token');
  sessionStorage.removeItem('civic_eye_token');
};

export const apiRequest = async (path, { method = 'GET', body } = {}) => {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || `Request failed (${response.status})`);
  }
  return result;
};
