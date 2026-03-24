/**
 * questionPaper.api.js
 * Axios helpers for the CIA Question Paper Generator module.
 */
import API from './axios';

// Get token helper matching the main application structure
const getAuthToken = () => {
    try {
        const user = JSON.parse(localStorage.getItem('user'));
        return user?.accessToken || null;
    } catch (_) {
        return null;
    }
};

export const listPapers = (params = {}) => API.get('/qp', { params });
export const getPaper = (id) => API.get(`/qp/${id}`);
export const createPaper = (data) => API.post('/qp', data);
export const updatePaper = (id, data) => API.put(`/qp/${id}`, data);
export const deletePaper = (id) => API.delete(`/qp/${id}`);
export const submitPaper = (id) => API.post(`/qp/${id}/submit`);
export const approvePaper = (id) => API.post(`/qp/${id}/approve`);
export const rejectPaper = (id, note) => API.post(`/qp/${id}/reject`, { note });

export const downloadExport = async (id, type, filename) => {
    const token = getAuthToken();
    const baseURL = API.defaults.baseURL;
    const res = await fetch(`${baseURL}/qp/${id}/export/${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error(`Export failed: ${res.statusText}`);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    a.parentNode.removeChild(a);
    window.URL.revokeObjectURL(url);
};

