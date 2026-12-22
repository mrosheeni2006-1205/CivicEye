export const CATEGORIES = [
  'All Categories',
  'Road Damage',
  'Garbage / Waste',
  'Water Leakage',
  'Broken Streetlight',
  'Open Manhole',
  'Damaged Footpath',
  'Other'
];

export const STATUSES = [
  'All Statuses',
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved'
];

export const VALID_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved'
];

export const PRIORITIES = [
  'All Priorities',
  'Critical',
  'High',
  'Medium',
  'Low'
];

export const DEPARTMENTS = [
  'Road Maintenance',
  'Sanitation',
  'Electricity',
  'Water Supply',
  'Public Safety'
];

export const normalizeDepartment = (department, category) => {
  if (department === null || department === '' || department === 'Unassigned') return 'Unassigned';
  if (DEPARTMENTS.includes(department)) return department;

  const value = String(department || '').toLowerCase();
  if (value.includes('road') || value.includes('transport') || value.includes('transportation') || value.includes('sidewalk')) {
    return 'Road Maintenance';
  }
  if (value.includes('sanitation') || value.includes('waste') || value.includes('garbage')) {
    return 'Sanitation';
  }
  if (value.includes('electric') || value.includes('streetlight') || value.includes('street lighting') || value.includes('lighting')) {
    return 'Electricity';
  }
  if (value.includes('water') || value.includes('sewer') || value.includes('drainage')) {
    return 'Water Supply';
  }
  if (value.includes('public') || value.includes('safety') || value.includes('manhole')) {
    return 'Public Safety';
  }

  switch (category) {
    case 'Road Damage':
    case 'Damaged Footpath':
      return 'Road Maintenance';
    case 'Garbage / Waste':
      return 'Sanitation';
    case 'Broken Streetlight':
      return 'Electricity';
    case 'Water Leakage':
      return 'Water Supply';
    case 'Open Manhole':
      return 'Public Safety';
    default:
      return 'Public Safety';
  }
};
