import { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Login | SubTrack AI',
  description: 'Sign in to your SubTrack AI subscription dashboard',
}

export default function LoginPage() {
  return <LoginForm />
}
