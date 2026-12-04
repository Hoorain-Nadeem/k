import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', withCredentials: true, timeout: 20000 });

export const errMsg = (e) => e?.response?.data?.message || (e?.code === 'ECONNABORTED' ? 'The request timed out. Try again.' : 'Could not reach the server. Check your connection.');
