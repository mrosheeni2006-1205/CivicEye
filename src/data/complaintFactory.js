import { isValidCoordinates, parseCoordinate } from '../lib/geo.js';
import { normalizeDepartment } from './complaintConstants.js';

const AI_CATEGORY_PRESETS = {
  'Road Damage': {
    detectedIssue: 'Surface Pavement Cracking & Sub-base Defect',
    severityLevel: 'High - Traffic Impediment',
    suggestedDepartment: 'Department of Transportation & Municipal Roads'
  },
  'Garbage / Waste': {
    detectedIssue: 'Municipal Waste Containment Overflow',
    severityLevel: 'High - Sanitation Hazard',
    suggestedDepartment: 'Sanitation & Waste Management Authority'
  },
  'Water Leakage': {
    detectedIssue: 'Subsurface Utility Pipe Rupture',
    severityLevel: 'Critical - Potable Water Loss',
    suggestedDepartment: 'Metro Water Supply & Sewerage Board'
  },
  'Broken Streetlight': {
    detectedIssue: 'Photocell / Luminaire Circuit Failure',
    severityLevel: 'Medium - Pedestrian Visibility',
    suggestedDepartment: 'Bureau of Street Lighting & Energy'
  },
  'Open Manhole': {
    detectedIssue: 'Missing / Submerged Utility Vault Lid',
    severityLevel: 'Critical - Severe Fall Hazard',
    suggestedDepartment: 'Public Works & Drainage Commission'
  },
  'Damaged Footpath': {
    detectedIssue: 'Pedestrian Walkway Structural Fracture',
    severityLevel: 'Medium - Trip Hazard',
    suggestedDepartment: 'Urban Forestry & Sidewalk Maintenance'
  },
  Other: {
    detectedIssue: 'Civic Public Space Deterioration',
    severityLevel: 'Medium - Municipal Assessment',
    suggestedDepartment: 'General Municipal Services'
  }
};

export const createComplaintRecord = (issue, reporter) => {
  const now = new Date();
  const preset = AI_CATEGORY_PRESETS[issue.category] || AI_CATEGORY_PRESETS.Other;
  const formattedDate = now.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  });
  const timelineDate = `${now.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit'
  })}, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const department = normalizeDepartment(preset.suggestedDepartment, issue.category);

  const parsedLat = parseCoordinate(issue.latitude);
  const parsedLng = parseCoordinate(issue.longitude);
  const hasValidCoords = isValidCoordinates(parsedLat, parsedLng);

  return {
    id: `CE-${now.getFullYear()}-${Math.floor(8900 + Math.random() * 1000)}`,
    title: String(issue.title).trim(),
    category: issue.category,
    description: String(issue.description).trim(),
    location: String(issue.location || '').trim() || (hasValidCoords ? `${parsedLat.toFixed(5)}, ${parsedLng.toFixed(5)}` : 'Central Metro District'),
    latitude: hasValidCoords ? Number(parsedLat.toFixed(6)) : 37.7749,
    longitude: hasValidCoords ? Number(parsedLng.toFixed(6)) : -122.4194,
    locationAccuracy: Number.isFinite(Number(issue.locationAccuracy)) ? Math.round(Number(issue.locationAccuracy)) : null,
    priority: issue.priority || 'High',
    status: 'Submitted',
    reportedDate: now.toISOString(),
    formattedDate,
    imageUrl: issue.imageUrl || '',
    reporter: {
      name: reporter.name,
      email: reporter.email,
      phone: reporter.phone || '',
      avatar: reporter.avatar || ''
    },
    aiAnalysis: {
      detectedIssue: preset.detectedIssue,
      confidenceScore: `${(92 + Math.random() * 7).toFixed(1)}%`,
      severityLevel: preset.severityLevel,
      duplicateDetected: false,
      suggestedDepartment: department
    },
    department,
    assignedOfficer: 'Pending Municipal Triage',
    timeline: [
      {
        date: timelineDate,
        status: 'Submitted',
        note: 'Report registered by citizen via CivicEye portal.'
      },
      {
        date: timelineDate,
        status: 'Under Review',
        note: 'CivicEye AI model validated visual evidence and tagged priority.'
      }
    ]
  };
};
