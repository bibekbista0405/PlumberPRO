import { prepareImage } from '../utils/imageUpload';
import { apiRequest } from './apiClient';
export const getServices = () => apiRequest('/services');
export const getAllServices = () => apiRequest('/services/admin/all');
export const createService = (payload) => apiRequest('/services', { method: 'POST', body: JSON.stringify(payload) });
export const updateService = (id, payload) => apiRequest(`/services/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
export const deleteService = (id) => apiRequest(`/services/${id}`, { method: 'DELETE' });
export const uploadServiceImage = async (id, file) => {
  const form = new FormData();
  form.append('photo', await prepareImage(file));
  return apiRequest(`/services/${id}/image`, { method: 'POST', body: form });
};
export const removeServiceImage = (id) => apiRequest(`/services/${id}/image`, { method: 'DELETE' });
