import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('perfumery_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('perfumery_token')
      localStorage.removeItem('perfumery_user')

      if (!window.location.pathname.startsWith('/admin/login')) {
        window.location.replace('/admin/login')
      }
    }
    return Promise.reject(error)
  }
)

export default api