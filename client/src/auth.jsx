
import { createContext, useContext, useState } from 'react'
import api from './api'

const C = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    JSON.parse(localStorage.getItem('perfumery_user') || 'null')
  )

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
    })

    if (!data.token || !data.user) {
      throw new Error('Invalid login response from server')
    }

    localStorage.setItem('perfumery_token', data.token)
    localStorage.setItem('perfumery_user', JSON.stringify(data.user))

    setUser(data.user)

    return data.user
  }

  // Registration creates an account only.
  // It does NOT store a JWT or authenticate the user.
  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    return data
  }

  const logout = () => {
    localStorage.removeItem('perfumery_token')
    localStorage.removeItem('perfumery_user')
    setUser(null)

    window.location.replace('/admin/login')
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
