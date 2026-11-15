import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, clearAuthToken, getAuthToken, saveAuthToken } from '../lib/api';
import { useToast } from './ToastContext';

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

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(DEFAULT_USER);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(Boolean(getAuthToken()));
  const { showToast } = useToast();

  useEffect(() => {
    if (!getAuthToken()) return;

    apiRequest('/auth/me')
      .then(({ user: currentUser }) => {
        setUser(currentUser);
        setIsAuthenticated(true);
      })
      .catch((error) => {
        clearAuthToken();
        console.error('Unable to restore the saved CivicEye session:', error);
        showToast('Your saved session has expired. Please sign in again.', 'warning');
      })
      .finally(() => setAuthLoading(false));
  }, [showToast]);

  const login = async (email, password, remember = true) => {
    const result = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    saveAuthToken(result.token, remember);
    setUser(result.user);
    setIsAuthenticated(true);
    return result.user;
  };

  const register = async ({ name, email, password }) => {
    const result = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password }
    });
    saveAuthToken(result.token);
    setUser(result.user);
    setIsAuthenticated(true);
    return result.user;
  };

  const updateProfile = async (updatedFields) => {
    const result = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: updatedFields
    });
    setUser(result.user);
    return result.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Unable to end the CivicEye server session:', error);
      showToast('Could not reach the server to end your session.', 'error');
    } finally {
      clearAuthToken();
      setIsAuthenticated(false);
      setUser(DEFAULT_USER);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, authLoading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
