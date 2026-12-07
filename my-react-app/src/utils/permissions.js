export const PERMISSION_LIST = [
  { key: 'dashboard',      label: 'Command Center',       desc: 'View main dashboard & KPIs' },
  { key: 'gis',            label: 'GIS Monitoring',       desc: 'View street map & feeder lines' },
  { key: 'location',       label: 'Location Hierarchy',   desc: 'Projects, Cities, Zones, Wards, Streets' },
  { key: 'ccms',           label: 'CCMS Network',         desc: 'View CCMS panels & 3-phase telemetry' },
  { key: 'ccms_control',   label: 'CCMS Light Control',   desc: 'Switch CCMS relays & operating mode' },
  { key: 'devices',        label: 'Devices & Telemetry',  desc: 'View ILM devices, live data & diagnostics' },
  { key: 'device_control', label: 'Device Control & Log', desc: 'Control ILM lights & record light/device changes' },
  { key: 'alerts',         label: 'Fault & Alerts',       desc: 'View & resolve alarms and alert rules' },
  { key: 'energy',         label: 'Energy & Run Hours',   desc: 'View energy analytics & burn hours' },
  { key: 'maintenance',    label: 'Maintenance & Jobs',   desc: 'Manage maintenance tickets & technician jobs' },
  { key: 'reports',        label: 'Reports & Analytics',  desc: 'Generate, print & export PDF/CSV reports' },
  { key: 'users',          label: 'Users & Permissions',  desc: 'Create & edit users and permissions' },
  { key: 'admin',          label: 'Audit & Settings',     desc: 'View audit logs & system settings' },
];

export const ROLE_OPTIONS = [
  { value: 'super_admin',      label: 'Super Admin' },
  { value: 'project_admin',    label: 'Project Admin' },
  { value: 'city_user',        label: 'City Manager / Operator' },
  { value: 'zone_user',        label: 'Zone Supervisor' },
  { value: 'ward_user',        label: 'Ward Operator' },
  { value: 'maintenance_user', label: 'Maintenance Technician' },
];

export const ROLE_DEFAULT_PERMISSIONS = {
  super_admin: PERMISSION_LIST.map(p => p.key),
  project_admin: ['dashboard', 'gis', 'location', 'ccms', 'ccms_control', 'devices', 'device_control', 'alerts', 'energy', 'maintenance', 'reports', 'users'],
  city_user: ['dashboard', 'gis', 'location', 'ccms', 'ccms_control', 'devices', 'device_control', 'alerts', 'energy', 'maintenance', 'reports'],
  zone_user: ['dashboard', 'gis', 'ccms', 'ccms_control', 'devices', 'device_control', 'alerts', 'energy', 'maintenance', 'reports'],
  ward_user: ['dashboard', 'gis', 'ccms', 'devices', 'alerts', 'energy', 'reports'],
  maintenance_user: ['dashboard', 'gis', 'ccms', 'devices', 'device_control', 'alerts', 'maintenance', 'reports'],
};

export function hasPermission(user, permKey) {
  if (!user) return false;
  if (!permKey) return true;
  if (user.role === 'super_admin') return true;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permKey);
  }
  const defaults = ROLE_DEFAULT_PERMISSIONS[user.role] || [];
  return defaults.includes(permKey);
}

