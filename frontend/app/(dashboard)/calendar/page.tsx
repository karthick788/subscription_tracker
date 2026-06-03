import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata: Metadata = {
  title: 'Calendar | SubTrack AI',
  description: 'Your subscription billing calendar',
}

export default function CalendarPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Calendar</h1>
        <p className="text-gray-400">Track your subscription billing dates</p>
      </div>

      <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="text-white">Coming Soon</CardTitle>
          <CardDescription>Calendar view will be available in Phase 2</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400">
            Phase 2 will include a calendar view of all your subscription billing dates with reminders.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
