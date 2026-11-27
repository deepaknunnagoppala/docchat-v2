import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/layout'
import { Dashboard, Documents, Chat, Settings, Auth } from './pages'
import { useAuthStore, useAuthInit } from './stores/authStore'
import { Loader2 } from 'lucide-react'
import { useEffect } from 'react'

// Public routes (no auth required)
function PublicRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Auth />} />
      <Route path="/register" element={<Auth />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

// Protected routes (auth required)
function ProtectedRoutes() {
  const { isAuthenticated, isLoading, refreshUser } = useAuthStore()

  // Initialize auth on mount
  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return (
    <Routes>
      <Route path="/" element={<Layout><Dashboard /></Layout>} />
      <Route path="/documents" element={<Layout><Documents /></Layout>} />
      <Route path="/chats" element={<Layout><Dashboard /></Layout>} /> {/* Redirect to dashboard for now */}
      <Route path="/chats/new" element={<Layout><Chat /></Layout>} />
      <Route path="/chats/:id" element={<Layout><Chat /></Layout>} />
      <Route path="/settings" element={<Layout><Settings /></Layout>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  const { isAuthenticated, isLoading } = useAuthStore()

  // Show loading while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return isAuthenticated ? <ProtectedRoutes /> : <PublicRoutes />
}

export default App