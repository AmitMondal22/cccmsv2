import client from './client.js';

export const getProjects = () => client.get('/org/projects');
export const getProjectDashboard = (id, params) => client.get(`/org/projects/${id}/dashboard`, { params });
export const createProject = (data) => client.post('/org/projects', data);
export const updateProject = (id, data) => client.put(`/org/projects/${id}`, data);
export const deleteProject = (id) => client.delete(`/org/projects/${id}`);

export const getCities = (params) => client.get('/org/cities', { params });
export const getCityDashboard = (id, params) => client.get(`/org/cities/${id}/dashboard`, { params });
export const createCity = (data) => client.post('/org/cities', data);
export const updateCity = (id, data) => client.put(`/org/cities/${id}`, data);
export const deleteCity = (id) => client.delete(`/org/cities/${id}`);

export const getZones = (params) => client.get('/org/zones', { params });
export const getZoneDashboard = (id, params) => client.get(`/org/zones/${id}/dashboard`, { params });
export const createZone = (data) => client.post('/org/zones', data);
export const updateZone = (id, data) => client.put(`/org/zones/${id}`, data);
export const deleteZone = (id) => client.delete(`/org/zones/${id}`);

export const getWards = (params) => client.get('/org/wards', { params });
export const getWardDashboard = (id, params) => client.get(`/org/wards/${id}/dashboard`, { params });
export const createWard = (data) => client.post('/org/wards', data);
export const updateWard = (id, data) => client.put(`/org/wards/${id}`, data);
export const deleteWard = (id) => client.delete(`/org/wards/${id}`);

export const getStreets = (params) => client.get('/org/streets', { params });
export const getStreetDashboard = (id, params) => client.get(`/org/streets/${id}/dashboard`, { params });
export const getHierarchyHistory = (scopeType, id, params) => client.get(`/org/${scopeType}/${id}/history`, { params });
export const createStreet = (data) => client.post('/org/streets', data);
export const updateStreet = (id, data) => client.put(`/org/streets/${id}`, data);
export const deleteStreet = (id) => client.delete(`/org/streets/${id}`);
