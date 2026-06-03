import { redirect } from 'next/navigation'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-cyan-500/10 rounded-full mix-blend-screen filter blur-3xl opacity-50 animate-pulse" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-amber-500/10 rounded-full mix-blend-screen filter blur-3xl opacity-50 animate-pulse" />
      </div>

      {/* Content */}
      <div className="relative z-10 w-full max-w-lg">
        {children}
      </div>
    </div>
  )
}
