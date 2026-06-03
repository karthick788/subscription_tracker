import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CreditCard, TrendingUp, AlertCircle, Zap } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Dashboard | SubTrack AI',
  description: 'Your subscription overview and insights',
}

export default function DashboardPage() {
  // Mock data for Phase 1
  const stats = [
    {
      icon: <CreditCard className="w-6 h-6" />,
      label: 'Total Monthly Cost',
      value: '$243.50',
      change: '+$12.50 from last month',
      color: 'from-blue-500 to-cyan-500',
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      label: 'Active Subscriptions',
      value: '12',
      change: '2 new this month',
      color: 'from-green-500 to-emerald-500',
    },
    {
      icon: <AlertCircle className="w-6 h-6" />,
      label: 'Expiring Soon',
      value: '2',
      change: 'In next 7 days',
      color: 'from-amber-500 to-orange-500',
    },
    {
      icon: <Zap className="w-6 h-6" />,
      label: 'Annual Savings',
      value: '$1,248',
      change: 'If optimized',
      color: 'from-purple-500 to-pink-500',
    },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Welcome Section */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Welcome to SubTrack AI</h1>
        <p className="text-gray-400">Here&apos;s your subscription overview for this month</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <Card
            key={index}
            className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl hover:border-white/20 transition-all"
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-400">{stat.label}</CardTitle>
                <div className={`p-2 rounded-lg bg-gradient-to-r ${stat.color} text-white opacity-90`}>
                  {stat.icon}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="text-2xl font-bold text-white">{stat.value}</div>
                <p className="text-xs text-gray-500">{stat.change}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Recent Subscriptions</CardTitle>
            <CardDescription>Your latest subscription updates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { name: 'Netflix Premium', date: 'Today', status: 'Active' },
                { name: 'Adobe Creative Cloud', date: 'Feb 15', status: 'Active' },
                { name: 'Spotify Family', date: 'Feb 10', status: 'Active' },
                { name: 'Discord Nitro', date: 'Feb 5', status: 'Expiring Soon' },
              ].map((sub, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                  <div>
                    <p className="font-medium text-white text-sm">{sub.name}</p>
                    <p className="text-xs text-gray-500">{sub.date}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      sub.status === 'Active'
                        ? 'bg-green-500/20 text-green-400'
                        : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Quick Actions</CardTitle>
            <CardDescription>Common tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <button className="w-full px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-medium text-sm transition-colors">
              Add Subscription
            </button>
            <button className="w-full px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-colors border border-white/20">
              View Analytics
            </button>
            <button className="w-full px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-colors border border-white/20">
              Settings
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
