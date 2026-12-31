import axios from 'axios'

const api = axios.create({
  baseURL: 'https://malabarprive-admin.onrender.com/api',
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

      // Immediately redirect to login
      if (window.location.pathname !== '/login') {
        window.location.replace('/login')
      }
    }

    return Promise.reject(error)
  }
)

export default api