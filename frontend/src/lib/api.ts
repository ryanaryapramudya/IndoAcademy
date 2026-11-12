import axios from 'axios';

// Buat instance axios dengan konfigurasi default
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor Request: Masukkan Token JWT secara otomatis ke Header jika tersedia
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('accessToken');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor Response: Tangani error 401 (Unauthorized) untuk otomatis log out atau refresh token
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Jika error 401 dan bukan merupakan request retry
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      if (typeof window !== 'undefined') {
        const refreshToken = localStorage.getItem('refreshToken');
        
        if (refreshToken) {
          try {
            // Coba panggil API refresh token ke backend NestJS
            const { data } = await axios.post(
              `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001'}/auth/refresh`,
              { refreshToken }
            );
            
            // Simpan token baru ke localStorage
            localStorage.setItem('accessToken', data.accessToken);
            if (data.refreshToken) {
              localStorage.setItem('refreshToken', data.refreshToken);
            }
            
            // Ulangi request asli dengan header Authorization yang baru
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
            }
            return api(originalRequest);
          } catch (refreshError) {
            // Jika refresh token juga gagal/kedaluwarsa, hapus semua token
            // Redirect ke login hanya kalau bukan endpoint publik
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            const url = originalRequest.url || '';
            const isPublic = url.includes('/public/') || url.includes('/auth/profile') || url.includes('/auth/refresh');
            if (!isPublic) {
              window.location.href = '/login';
            }
            return Promise.reject(refreshError);
          }
        } else {
          // Jika tidak ada refresh token, cek apakah ini endpoint publik
          // Kalau publik, jangan redirect ke login (guest boleh akses)
          const url = originalRequest.url || '';
          const isPublic = url.includes('/public/') || url.includes('/auth/profile') || url.includes('/auth/refresh');
          localStorage.removeItem('accessToken');
          if (!isPublic) {
            window.location.href = '/login';
          }
        }
      }
    }
    
    return Promise.reject(error);
  }
);

export default api;
