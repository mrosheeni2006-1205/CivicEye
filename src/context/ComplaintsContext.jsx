import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const dedupeComplaints = (list = []) => {
  const seen = new Set();
  const unique = [];
  for (const item of list) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
};

const ComplaintsContext = createContext(null);

const buildQueryString = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

export const ComplaintsProvider = ({ children }) => {
  const [complaints, setComplaints] = useState([]);
  const [complaintsLoading, setComplaintsLoading] = useState(true);
  const [complaintsError, setComplaintsError] = useState('');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const requestId = useRef(0);
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const refreshComplaints = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setComplaintsLoading(true);
    setComplaintsError('');
    try {
      const result = await apiRequest('/complaints');
      if (currentRequestId === requestId.current) {
        setComplaints(dedupeComplaints(result.complaints || []));
      }
    } catch (error) {
      if (currentRequestId !== requestId.current) return;
      console.error('Unable to load CivicEye complaints:', error);
      setComplaintsError(error.message);
      showToast(`Could not load civic issues: ${error.message}`, 'error');
    } finally {
      if (currentRequestId === requestId.current) {
        setComplaintsLoading(false);
      }
    }
  }, [showToast]);

  useEffect(() => {
    refreshComplaints();
  }, [refreshComplaints, isAuthenticated]);

  const fetchFilteredComplaints = useCallback(async (params = {}) => {
    return apiRequest(`/complaints${buildQueryString(params)}`);
  }, []);

  const fetchNearbyComplaints = useCallback(async (params = {}) => {
    return apiRequest(`/complaints/nearby${buildQueryString(params)}`);
  }, []);

  const checkComplaintDuplicates = useCallback(async (issue) => {
    return apiRequest('/complaints/duplicates/check', {
      method: 'POST',
      body: issue
    });
  }, []);

  const fetchHotspots = useCallback(async (params = {}) => {
    return apiRequest(`/complaints/hotspots${buildQueryString(params)}`);
  }, []);

  const reverseGeocode = useCallback(async (lat, lng) => {
    return apiRequest(`/geocode/reverse${buildQueryString({ lat, lng })}`);
  }, []);

  const fetchPublicStats = useCallback(async () => {
    return apiRequest('/stats');
  }, []);

  const fetchAdminOverview = useCallback(async () => {
    return apiRequest('/admin/overview');
  }, []);

  const fetchAdminComplaints = useCallback(async (params = {}) => {
    return apiRequest(`/admin/complaints${buildQueryString(params)}`);
  }, []);

  const updateAdminComplaint = useCallback(async (id, payload) => {
    const result = await apiRequest(`/admin/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload
    });
    setComplaints((previous) =>
      dedupeComplaints(previous.map((item) => (item.id === id ? result.complaint : item)))
    );
    setSelectedComplaint((current) =>
      current?.id === id ? result.complaint : current
    );
    return result;
  }, []);

  const verifyAdminRepair = useCallback(async (id) => {
    const result = await apiRequest(`/admin/complaints/${encodeURIComponent(id)}/verify-repair`, {
      method: 'POST'
    });
    setComplaints((previous) =>
      dedupeComplaints(previous.map((item) => (item.id === id ? result.complaint : item)))
    );
    setSelectedComplaint((current) =>
      current?.id === id ? result.complaint : current
    );
    return result;
  }, []);

  const addComplaint = async (newIssue) => {
    const result = await apiRequest('/complaints', {
      method: 'POST',
      body: newIssue
    });
    setComplaints((previous) =>
      dedupeComplaints([result.complaint, ...previous])
    );
    return result.complaint;
  };

  const updateComplaintStatus = async (id, newStatus) => {
    const result = await apiRequest(`/complaints/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status: newStatus }
    });
    setComplaints((previous) =>
      dedupeComplaints(previous.map((item) => (item.id === id ? result.complaint : item)))
    );
    setSelectedComplaint((current) =>
      current?.id === id ? result.complaint : current
    );
    return result.complaint;
  };

  return (
    <ComplaintsContext.Provider
      value={{
        complaints,
        complaintsLoading,
        complaintsError,
        selectedComplaint,
        setSelectedComplaint,
        addComplaint,
        updateComplaintStatus,
        refreshComplaints,
        fetchFilteredComplaints,
        fetchNearbyComplaints,
        checkComplaintDuplicates,
        fetchHotspots,
        reverseGeocode,
        fetchPublicStats,
        fetchAdminOverview,
        fetchAdminComplaints,
        updateAdminComplaint,
        verifyAdminRepair
      }}
    >
      {children}
    </ComplaintsContext.Provider>
  );
};

export const useComplaints = () => {
  const context = useContext(ComplaintsContext);
  if (!context) {
    throw new Error('useComplaints must be used within a ComplaintsProvider');
  }
  return context;
};
