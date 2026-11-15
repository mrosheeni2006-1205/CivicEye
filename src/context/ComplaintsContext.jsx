import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const ComplaintsContext = createContext(null);

export const ComplaintsProvider = ({ children }) => {
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const requestId = useRef(0);
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const refreshComplaints = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    try {
      const result = await apiRequest('/complaints');
      if (currentRequestId === requestId.current) setComplaints(result.complaints);
    } catch (error) {
      if (currentRequestId !== requestId.current) return;
      console.error('Unable to load CivicEye complaints:', error);
      showToast(`Could not load civic issues: ${error.message}`, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    refreshComplaints();
  }, [refreshComplaints, isAuthenticated]);

  const addComplaint = async (newIssue) => {
    const result = await apiRequest('/complaints', {
      method: 'POST',
      body: newIssue
    });
    setComplaints((previous) => [result.complaint, ...previous]);
    return result.complaint;
  };

  const updateComplaintStatus = async (id, newStatus) => {
    const result = await apiRequest(`/complaints/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status: newStatus }
    });
    setComplaints((previous) => previous.map((item) =>
      item.id === id ? result.complaint : item
    ));
    setSelectedComplaint((current) =>
      current?.id === id ? result.complaint : current
    );
    return result.complaint;
  };

  return (
    <ComplaintsContext.Provider
      value={{
        complaints,
        selectedComplaint,
        setSelectedComplaint,
        addComplaint,
        updateComplaintStatus,
        refreshComplaints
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
