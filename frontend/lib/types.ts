export interface User {
  id: string
  email: string
  name: string
}

export interface Subscription {
  id: string
  name: string
  category: string
  cost: number
  billingCycle: 'monthly' | 'yearly' | 'weekly'
  nextBillingDate: string
  status: 'active' | 'paused' | 'cancelled'
  notes?: string
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterCredentials {
  email: string
  password: string
  name: string
}
