'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import type { User, LoginCredentials, RegisterCredentials } from './types'

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (credentials: RegisterCredentials) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Mock credentials for Phase 1
const MOCK_USERS = [
  {
    id: '1',
    email: 'demo@example.com',
    password: 'Password123!',
    name: 'Demo User',
  },
  {
    id: '2',
    email: 'user@test.com',
    password: 'Test123!',
    name: 'Test User',
  },
]

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Check for existing token on mount
  useEffect(() => {
    const token = localStorage.getItem('auth_token')
    const userData = localStorage.getItem('user_data')

    if (token && userData) {
      try {
        const parsed = JSON.parse(userData)
        setUser(parsed)
      } catch {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('user_data')
      }
    }
    setIsLoading(false)
  }, [])

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true)
    try {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 500))

      const foundUser = MOCK_USERS.find((u) => u.email === credentials.email)

      if (!foundUser || foundUser.password !== credentials.password) {
        throw new Error('Invalid email or password')
      }

      const { password, ...userWithoutPassword } = foundUser
      const token = btoa(JSON.stringify({ userId: foundUser.id, email: foundUser.email }))

      localStorage.setItem('auth_token', token)
      localStorage.setItem('user_data', JSON.stringify(userWithoutPassword))
      setUser(userWithoutPassword)
    } finally {
      setIsLoading(false)
    }
  }

  const register = async (credentials: RegisterCredentials) => {
    setIsLoading(true)
    try {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 500))

      const existingUser = MOCK_USERS.find((u) => u.email === credentials.email)
      if (existingUser) {
        throw new Error('Email already registered')
      }

      // In Phase 1, we'll auto-register by creating a mock user
      const newUser = {
        id: String(MOCK_USERS.length + 1),
        email: credentials.email,
        name: credentials.name,
      }

      const token = btoa(JSON.stringify({ userId: newUser.id, email: newUser.email }))

      localStorage.setItem('auth_token', token)
      localStorage.setItem('user_data', JSON.stringify(newUser))
      setUser(newUser)
    } finally {
      setIsLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user_data')
    setUser(null)
  }

  const contextValue: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
  }

  return React.createElement(
    AuthContext.Provider,
    { value: contextValue },
    children
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
