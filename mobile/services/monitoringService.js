import api from './api';

export const getDashboard = async (dumperId) =>
  (await api.get('/dashboard', { params: dumperId ? { dumperId } : {} })).data;
export const getRoadConditions = async (dumperId) =>
  (await api.get('/road-conditions', { params: dumperId ? { dumperId } : {} })).data;
export const saveRoadCondition = async (data) => (await api.post('/road-conditions', data)).data;
export const recordTyreReading = async (tyreId, data) =>
  (await api.post(`/tyres/${encodeURIComponent(tyreId)}/readings`, data)).data;
export const getTyreReadings = async (tyreId) =>
  (await api.get(`/tyres/${encodeURIComponent(tyreId)}/readings`)).data;
export const recordTyreInspection = async (tyreId, data) =>
  (await api.post(`/tyres/${encodeURIComponent(tyreId)}/inspections`, data)).data;
export const getTyreInspections = async (tyreId) =>
  (await api.get(`/tyres/${encodeURIComponent(tyreId)}/inspections`)).data;
