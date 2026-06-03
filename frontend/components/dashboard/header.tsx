'use client'

import { Bell, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function Header() {
  return (
    <header className="sticky top-0 z-20 bg-gradient-to-b from-slate-950/95 to-slate-950/50 backdrop-blur-xl border-b border-white/10">
      <div className="px-6 py-4 flex items-center justify-between">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" size={18} />
            <Input
              placeholder="Search subscriptions..."
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-gray-600 focus:bg-white/10"
            />
          </div>
        </div>

        <div className="flex items-center gap-4 ml-6">
          <Button
            variant="ghost"
            size="icon"
            className="relative text-gray-400 hover:text-white"
          >
            <Bell size={20} />
            <span className="absolute top-2 right-2 w-2 h-2 bg-amber-500 rounded-full" />
          </Button>
        </div>
      </div>
    </header>
  )
}
