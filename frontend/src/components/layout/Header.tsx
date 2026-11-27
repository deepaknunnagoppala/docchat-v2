import { Menu, Sun, Moon, Monitor, Bell, Search, Command } from 'lucide-react'
import { useUIStore } from '../../stores/uiStore'
import { useAuthStore } from '../../stores/authStore'
import { Button, Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator } from '../ui'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

export function Header() {
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const { user } = useAuthStore()
  const { theme, setTheme } = useTheme()
  const { t } = useTranslation()

  return (
    <header className={cn('fixed top-0 right-0 z-30 h-16 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b', sidebarOpen ? 'left-64' : 'left-20')}>
      <div className="flex h-full items-center justify-between px-4 gap-4">
        {/* Mobile menu button */}
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={toggleSidebar}
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Search */}
        <div className={cn('flex-1 max-w-md', 'lg:max-w-lg')}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              placeholder={t('search')}
              className="w-full h-10 pl-10 pr-4 rounded-lg border border-input bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label={t('search')}
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 px-2 py-0.5 text-xs text-muted-foreground bg-muted rounded">
              <Command className="h-3 w-3" />
              <span>K</span>
            </kbd>
          </div>
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          {/* Notifications */}
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell className="h-5 w-5" />
          </Button>

          {/* User menu dropdown */}
          <Dropdown>
            <DropdownTrigger variant="ghost" className="relative h-9 w-9 rounded-full overflow-hidden bg-muted">
              <div className="h-full w-full flex items-center justify-center bg-primary text-primary-foreground font-medium">
                {user?.full_name ? user.full_name[0].toUpperCase() : user?.email?.[0].toUpperCase()}
              </div>
            </DropdownTrigger>
            <DropdownContent align="end" className="w-56">
              <div className="px-2 py-1">
                <p className="text-sm font-medium truncate">{user?.full_name || user?.email}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
              <DropdownSeparator />
              <DropdownItem onSelect={() => window.location.href = '/settings'}>
                <Settings className="h-4 w-4 mr-2" />
                {t('settings')}
              </DropdownItem>
              <DropdownItem onSelect={() => useAuthStore.getState().logout()} className="text-destructive focus:text-destructive">
                <LogOut className="h-4 w-4 mr-2" />
                {t('logout')}
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </div>
    </header>
  )
}