// mobile/services/roadReportService.js
// Client service for Road Condition Reports, Maintenance Alerts & Admin Analytics

import api from './api';

// Submit new operator road condition report
export const submitRoadReport = async (reportData) => {
  const response = await api.post('/road-reports', reportData);
  return response.data;
};

// Get all road reports with optional filters: { dumperId, status, priority, roadLocation }
export const getRoadReports = async (filters = {}) => {
  const response = await api.get('/road-reports', { params: filters });
  return response.data;
};

// Get single road report by ID
export const getRoadReportById = async (id) => {
  const response = await api.get(`/road-reports/${id}`);
  return response.data;
};

// Maintenance team update (assign technician, task, update status, add service notes)
export const updateRoadReport = async (id, updateData) => {
  const response = await api.put(`/road-reports/${id}`, updateData);
  return response.data;
};

// Get Admin and Maintenance summary metrics
export const getRoadReportsSummary = async () => {
  const response = await api.get('/road-reports/stats/summary');
  return response.data;
};
