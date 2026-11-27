import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, FileText, MessageSquare, Settings, Plus, ChevronLeft, ChevronRight, LogOut, User, Bell } from 'lucide-react'
import { useAuthStore } from '../../stores/authStore'
import { useUIStore } from '../../stores/uiStore'
import { Button } from '../ui'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

const navigation = [
  { name: 'dashboard', href: '/', icon: LayoutDashboard },
  { name: 'documents', href: '/documents', icon: FileText },
  { name: 'chats', href: '/chats', icon: MessageSquare },
  { name: 'settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const location = useLocation()
  const { t } = useTranslation()

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen bg-card border-r transition-all duration-300 flex flex-col',
        sidebarOpen ? 'w-64' : 'w-20'
      )}
    >
      {/* Brand */}
      <div className={cn('flex items-center justify-between h-16 px-4 border-b', !sidebarOpen && 'justify-center')}>
        <NavLink to="/" className="flex items-center gap-2" title={t('appName')}>
          <span className="text-2xl">📚</span>
          {sidebarOpen && <span className="font-bold text-xl text-foreground">DocChat</span>}
        </NavLink>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className={cn('h-8 w-8', !sidebarOpen && 'ml-auto')}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {sidebarOpen ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navigation.map((item) => {
          const isActive = location.pathname === item.href || (item.href !== '/' && location.pathname.startsWith(item.href))
          const Icon = item.icon

          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                !sidebarOpen && 'justify-center'
              )}
              title={sidebarOpen ? undefined : t(item.name)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {sidebarOpen && <span>{t(item.name)}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* New Chat Button */}
      {sidebarOpen && (
        <div className="p-3 border-t">
          <Button
            asChild
            className="w-full justify-start gap-2"
            onClick={() => window.location.href = '/chats/new'}
          >
            <Plus className="h-5 w-5" />
            <span>{t('newChat')}</span>
          </Button>
        </div>
      )}

      {/* User Menu */}
      <div className={cn('p-3 border-t', !sidebarOpen && 'hidden')}>
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
            {user?.full_name ? user.full_name[0].toUpperCase() : user?.email?.[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.full_name || user?.email}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-2">
          <Button variant="ghost" size="sm" className="flex-1 justify-start gap-2" onClick={() => window.location.href = '/settings'}>
            <Settings className="h-4 w-4" />
            <span>{t('settings')}</span>
          </Button>
          <Button variant="ghost" size="sm" className="flex-1 justify-start gap-2 text-destructive hover:text-destructive" onClick={logout}>
            <LogOut className="h-4 w-4" />
            <span>{t('logout')}</span>
          </Button>
        </div>
      </div>

      {!sidebarOpen && (
        <div className="absolute bottom-0 left-full top-0 w-48 bg-card border border-l-0 shadow-lg p-3 opacity-0 pointer-events-none transition-opacity group-hover:opacity-100" style={{ zIndex: 50 }}>
          <div className="space-y-2">
            <div className="px-2 py-2">
              <p className="text-sm font-medium">{user?.full_name || user?.email}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2" onClick={() => window.location.href = '/settings'}>
              <Settings className="h-4 w-4" />
              <span>{t('settings')}</span>
            </Button>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-destructive hover:text-destructive" onClick={logout}>
              <LogOut className="h-4 w-4" />
              <span>{t('logout')}</span>
            </Button>
          </div>
        </div>
      )}
    </aside>
  )
}