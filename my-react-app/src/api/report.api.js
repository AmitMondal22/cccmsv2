import client from './client.js';

export const getCityReport = (cityId) => client.get(`/reports/city/${cityId}`);
export const getZoneReport = (zoneId) => client.get(`/reports/zone/${zoneId}`);
export const getWardReport = (wardId) => client.get(`/reports/ward/${wardId}`);
export const getFaultReport = (params) => client.get('/reports/faults', { params });
export const getTelemetryDataReport = (params) => client.get('/reports/telemetry-data', { params });
export const getDeviceSummaryReport = (params) => client.get('/reports/device-summary', { params });
export const getCCMSReport = (params) => client.get('/reports/ccms', { params });
export const getMaintenanceReport = (params) => client.get('/reports/maintenance', { params });
export const getDeviceChangeReport = (params) => client.get('/reports/device-changes', { params });
export const getLightOnOffReport = (params) => client.get('/reports/light-on-off', { params });
