import { Metadata } from 'next'
import { RegisterForm } from '@/components/auth/register-form'

export const metadata: Metadata = {
  title: 'Register | SubTrack AI',
  description: 'Create your SubTrack AI account',
}

export default function RegisterPage() {
  return <RegisterForm />
}
