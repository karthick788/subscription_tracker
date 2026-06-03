'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard,
  CreditCard,
  BarChart3,
  Calendar,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react'

interface NavItem {
  name: string
  href: string
  icon: React.ReactNode
}

export function Sidebar() {
  const pathname = usePathname()
  const { logout, user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)

  const navItems: NavItem[] = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: <LayoutDashboard size={20} />,
    },
    {
      name: 'Subscriptions',
      href: '/subscriptions',
      icon: <CreditCard size={20} />,
    },
    {
      name: 'Analytics',
      href: '/analytics',
      icon: <BarChart3 size={20} />,
    },
    {
      name: 'Calendar',
      href: '/calendar',
      icon: <Calendar size={20} />,
    },
    {
      name: 'Settings',
      href: '/settings',
      icon: <Settings size={20} />,
    },
  ]

  const isActive = (href: string) => pathname === href

  const NavContent = () => (
    <nav className="flex-1 flex flex-col gap-2">
      {navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setIsOpen(false)}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
            isActive(item.href)
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          {item.icon}
          <span className="text-sm font-medium">{item.name}</span>
        </Link>
      ))}
    </nav>
  )

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-white/10 border border-white/20 text-white hover:bg-white/20"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Sidebar backdrop for mobile */}
      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:relative w-64 h-screen bg-gradient-to-b from-slate-950/95 to-slate-900/95 backdrop-blur-xl border-r border-white/10 flex flex-col z-40 transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="px-6 py-8 border-b border-white/10">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent">
            SubTrack
          </h1>
          <p className="text-xs text-gray-500 mt-1">AI Subscription Manager</p>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto p-4">
          <NavContent />
        </div>

        {/* User Info Section */}
        <div className="border-t border-white/10 p-4">
          <div className="mb-4 p-3 bg-white/5 border border-white/10 rounded-lg">
            <p className="text-xs text-gray-500">Signed in as</p>
            <p className="text-sm font-semibold text-white truncate">{user?.name || user?.email}</p>
          </div>

          <Button
            onClick={logout}
            variant="outline"
            className="w-full justify-center gap-2 bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
          >
            <LogOut size={16} />
            Logout
          </Button>
        </div>
      </aside>
    </>
  )
}
