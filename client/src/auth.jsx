import { createContext, useContext, useState } from 'react'
import api from './api'

const C = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    JSON.parse(
      localStorage.getItem('perfumery_user') || 'null'
    )
  )

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
    })

    localStorage.setItem(
      'perfumery_token',
      data.token
    )

    localStorage.setItem(
      'perfumery_user',
      JSON.stringify(data.user)
    )

    setUser(data.user)
  }

  const register = async (payload) => {
    const { data } = await api.post(
      '/auth/register',
      payload
    )

    localStorage.setItem(
      'perfumery_token',
      data.token
    )

    localStorage.setItem(
      'perfumery_user',
      JSON.stringify(data.user)
    )

    setUser(data.user)
  }

  const logout = () => {
    localStorage.removeItem('perfumery_token')
    localStorage.removeItem('perfumery_user')
    setUser(null)

    window.location.replace('/login')
  }

  return (
    <C.Provider
      value={{
        user,
        login,
        register,
        logout,
      }}
    >
      {children}
    </C.Provider>
  )
}

export const useAuth = () => useContext(C)