import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, Edit2, Trash2 } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Subscriptions | SubTrack AI',
  description: 'Manage your subscriptions',
}

export default function SubscriptionsPage() {
  const subscriptions = [
    { id: 1, name: 'Netflix Premium', cost: '$15.99', cycle: 'Monthly', nextBilling: 'Feb 28' },
    { id: 2, name: 'Adobe Creative Cloud', cost: '$54.99', cycle: 'Monthly', nextBilling: 'Mar 5' },
    { id: 3, name: 'Spotify Family', cost: '$16.99', cycle: 'Monthly', nextBilling: 'Mar 10' },
    { id: 4, name: 'Discord Nitro', cost: '$9.99', cycle: 'Monthly', nextBilling: 'Mar 15' },
  ]

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Subscriptions</h1>
          <p className="text-gray-400">Manage all your subscriptions in one place</p>
        </div>
        <Button className="bg-amber-500 hover:bg-amber-600 text-white gap-2">
          <Plus size={18} />
          Add Subscription
        </Button>
      </div>

      <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="text-white">Your Subscriptions</CardTitle>
          <CardDescription>Total: {subscriptions.length} subscriptions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-colors"
              >
                <div className="flex-1">
                  <p className="font-semibold text-white">{sub.name}</p>
                  <p className="text-sm text-gray-500">Next billing: {sub.nextBilling}</p>
                </div>
                <div className="text-right mr-6">
                  <p className="font-bold text-amber-400">{sub.cost}</p>
                  <p className="text-xs text-gray-500">{sub.cycle}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" className="text-gray-400 hover:text-white">
                    <Edit2 size={18} />
                  </Button>
                  <Button variant="ghost" size="icon" className="text-gray-400 hover:text-red-400">
                    <Trash2 size={18} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
