import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata: Metadata = {
  title: 'Analytics | SubTrack AI',
  description: 'Your subscription analytics and insights',
}

export default function AnalyticsPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Analytics</h1>
        <p className="text-gray-400">View your subscription trends and spending patterns</p>
      </div>

      <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="text-white">Coming Soon</CardTitle>
          <CardDescription>Analytics charts and insights will be available in Phase 2</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400">
            Phase 2 will include detailed spending analytics, charts, trends, and AI-powered insights.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
