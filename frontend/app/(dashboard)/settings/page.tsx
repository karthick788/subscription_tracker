import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Settings | SubTrack AI',
  description: 'Manage your account settings',
}

export default function SettingsPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="text-gray-400">Manage your account and preferences</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Account</CardTitle>
            <CardDescription>Basic account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm text-gray-400">Email</label>
              <p className="text-white font-medium">user@example.com</p>
            </div>
            <Button className="w-full bg-white/10 hover:bg-white/20 text-white border border-white/20">
              Change Email
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Security</CardTitle>
            <CardDescription>Manage your security settings</CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full bg-white/10 hover:bg-white/20 text-white border border-white/20">
              Change Password
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Notifications</CardTitle>
            <CardDescription>Notification preferences</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-gray-400 text-sm">Coming in Phase 2</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white/10 to-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-white">Theme</CardTitle>
            <CardDescription>Appearance settings</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-gray-400 text-sm">Dark theme enabled (Phase 2: Light theme support)</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
