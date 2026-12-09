import { apiRequest } from './apiClient';

export const createEmergency = (body) => apiRequest('/live/emergency', { method: 'POST', body: JSON.stringify(body) });
export const getOpenEmergencies = () => apiRequest('/live/emergency/open');
export const acceptEmergency = (id) => apiRequest(`/live/emergency/${id}/accept`, { method: 'POST' });
export const postLiveLocation = (id, body) => apiRequest(`/live/${id}/location`, { method: 'POST', body: JSON.stringify(body) });
export const getTracking = (id) => apiRequest(`/live/${id}/tracking`);
