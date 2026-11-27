import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { User, Bell, Key, Shield, Palette, Globe, Save, Loader2, Copy, Check, Trash2, Plus } from 'lucide-react'
import { Button, Input, Card, CardHeader, CardTitle, CardContent, CardDescription, Badge } from '../components/ui'
import { Modal, ConfirmDialog } from '../components/ui'
import { Layout } from '../components/layout'
import { authApi } from '../utils/api'
import { useAuthStore } from '../stores/authStore'
import { useUIStore } from '../stores/uiStore'
import { useTranslation } from 'react-i18next'
import { useTheme } from 'next-themes'
import { cn } from '../utils/helpers'

const profileSchema = z.object({
  full_name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email'),
})

type ProfileForm = z.infer<typeof profileSchema>

const apiKeySchema = z.object({
  name: z.string().max(100).optional(),
  expires_days: z.number().min(1).max(365).optional(),
})

type APIKeyForm = z.infer<typeof apiKeySchema>

export function Settings() {
  const { t } = useTranslation()
  const { user, updateMe, logout } = useAuthStore()
  const { addToast } = useUIStore()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'apiKeys' | 'security'>('profile')
  const [saving, setSaving] = useState(false)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [showKeyModal, setShowKeyModal] = useState(false)
  const [deleteKeyId, setDeleteKeyId] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Profile form
  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user?.full_name || '',
      email: user?.email || '',
    },
  })

  const onProfileSubmit = async (data: ProfileForm) => {
    setSaving(true)
    try {
      await updateMe({ full_name: data.full_name })
      addToast({ type: 'success', title: t('settingsSaved') })
    } catch (error) {
      addToast({ type: 'error', title: t('error'), message: 'Failed to update profile' })
    } finally {
      setSaving(false)
    }
  }

  // API Keys
  const { data: keysData, refetch: refetchKeys } = useQuery({
    queryKey: ['apiKeys'],
    queryFn: () => authApi.listApiKeys(),
  })

  const createKeyMutation = useMutation({
    mutationFn: (data: APIKeyForm) => authApi.createApiKey(data),
    onSuccess: (response) => {
      setNewKey(response.data.key)
      setShowKeyModal(true)
      refetchKeys()
      addToast({ type: 'success', title: t('apiKeyCreated') })
    },
    onError: () => addToast({ type: 'error', title: t('error'), message: 'Failed to create API key' }),
  })

  const deleteKeyMutation = useMutation({
    mutationFn: (keyId: string) => authApi.deleteApiKey(keyId),
    onSuccess: () => {
      refetchKeys()
      setShowDeleteConfirm(false)
      setDeleteKeyId(null)
      addToast({ type: 'success', title: t('deleteSuccess') })
    },
    onError: () => addToast({ type: 'error', title: t('deleteFailed') }),
  })

  const handleCreateKey = (data: APIKeyForm) => {
    createKeyMutation.mutate(data)
  }

  const handleDeleteKey = (keyId: string) => {
    setDeleteKeyId(keyId)
    setShowDeleteConfirm(true)
  }

  const confirmDeleteKey = () => {
    if (deleteKeyId) {
      deleteKeyMutation.mutate(deleteKeyId)
    }
  }

  const copyKey = () => {
    if (newKey) {
      navigator.clipboard.writeText(newKey)
      addToast({ type: 'success', title: t('keyCopied') })
    }
  }

  return (
    <Layout>
      <div className="max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">{t('settings')}</h1>
          <p className="text-muted-foreground mt-1">{t('manageAccount')}</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b">
          {[
            { id: 'profile', label: t('profile'), icon: User },
            { id: 'appearance', label: t('appearance'), icon: Palette },
            { id: 'apiKeys', label: t('apiKeys'), icon: Key },
            { id: 'security', label: t('security'), icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <Card>
            <CardHeader>
              <CardTitle>{t('profile')}</CardTitle>
              <CardDescription>{t('updateProfileInfo')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4 max-w-md">
                <Input
                  {...profileForm.register('full_name')}
                  label={t('fullName')}
                  placeholder={t('fullName')}
                  error={profileForm.formState.errors.full_name?.message}
                />
                <Input
                  {...profileForm.register('email')}
                  label={t('email')}
                  type="email"
                  placeholder={t('email')}
                  error={profileForm.formState.errors.email?.message}
                  disabled
                />
                <p className="text-sm text-muted-foreground">{t('emailCannotChange')}</p>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  {t('saveChanges')}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Appearance Tab */}
        {activeTab === 'appearance' && (
          <Card>
            <CardHeader>
              <CardTitle>{t('appearance')}</CardTitle>
              <CardDescription>{t('customizeLook')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-3">{t('theme')}</label>
                <div className="flex gap-4">
                  {['light', 'dark', 'system'].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTheme(t as any)}
                      className={cn(
                        'flex-1 p-4 rounded-lg border-2 transition-colors flex flex-col items-center gap-2',
                        theme === t ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                      )}
                    >
                      <span className="text-lg font-medium capitalize">{t}</span>
                      <span className="text-xs text-muted-foreground">
                        {t === 'system' ? 'Follows OS' : t === 'dark' ? 'Dark mode' : 'Light mode'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-3">{t('language')}</label>
                <select
                  value="en"
                  onChange={(e) => {}}
                  className="w-full max-w-xs px-3 py-2 rounded-lg border border-input bg-background"
                >
                  <option value="en">English</option>
                </select>
              </div>
            </CardContent>
          </Card>
        )}

        {/* API Keys Tab */}
        {activeTab === 'apiKeys' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">{t('apiKeys')}</h3>
                <p className="text-sm text-muted-foreground">{t('manageApiKeys')}</p>
              </div>
              <Button onClick={() => setShowKeyModal(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                {t('createApiKey')}
              </Button>
            </div>

            {keysData?.api_keys && keysData.api_keys.length > 0 ? (
              <Card>
                <CardContent className="p-0">
                  <div className="divide-y">
                    {keysData.api_keys.map((key: any) => (
                      <div key={key.id} className="p-4 flex items-center justify-between hover:bg-muted/50">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10 text-primary">
                            <Key className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-medium">{key.name || t('unnamedKey')}</p>
                            <p className="text-xs text-muted-foreground">
                              {t('created')}: {new Date(key.created_at).toLocaleDateString()}
                              {key.expires_at && ` • ${t('expires')}: ${new Date(key.expires_at).toLocaleDateString()}`}
                              {key.last_used_at && ` • ${t('lastUsed')}: ${new Date(key.last_used_at).toLocaleDateString()}`}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteKey(key.id)} className="text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <Key className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">{t('noApiKeys')}</h3>
                  <p className="text-muted-foreground mb-4">{t('createFirstKey')}</p>
                  <Button onClick={() => setShowKeyModal(true)} className="gap-2">
                    <Plus className="h-4 w-4" />
                    {t('createApiKey')}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <Card>
            <CardHeader>
              <CardTitle>{t('security')}</CardTitle>
              <CardDescription>{t('securitySettings')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{t('twoFactorAuth')}</p>
                  <p className="text-sm text-muted-foreground">{t('addExtraSecurity')}</p>
                </div>
                <Button variant="outline">{t('enable')}</Button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{t('passwordChange')}</p>
                  <p className="text-sm text-muted-foreground">{t('updatePassword')}</p>
                </div>
                <Button variant="outline">{t('change')}</Button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-destructive">{t('deleteAccount')}</p>
                  <p className="text-sm text-muted-foreground">{t('permanentlyDelete')}</p>
                </div>
                <Button variant="destructive" onClick={logout}>{t('deleteAccount')}</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create API Key Modal */}
        <Modal open={showKeyModal} onClose={() => { setShowKeyModal(false); setNewKey(null) }} title={t('createApiKey')}>
          <form onSubmit={createKeyMutation.mutate} className="space-y-4">
            <Input
              {...register('name')}
              label={t('apiKeyName')}
              placeholder={t('apiKeyNamePlaceholder')}
            />
            <Input
              {...register('expires_days', { valueAsNumber: true })}
              label={t('apiKeyExpires')}
              type="number"
              placeholder="30"
              helperText={t('expiresDaysHelper')}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setShowKeyModal(false)}>{t('cancel')}</Button>
              <Button type="submit" disabled={createKeyMutation.isPending}>
                {createKeyMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                {t('createApiKey')}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Show Key Modal */}
        {newKey && (
          <Modal open={true} onClose={() => { setShowKeyModal(false); setNewKey(null) }} title={t('apiKeyCreated')}>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('saveKeyNow')}</p>
              <div className="flex items-center gap-2 p-3 bg-muted rounded-lg font-mono text-sm break-all">
                {newKey}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={copyKey}>
                  <Copy className="h-4 w-4 mr-2" />
                  {t('copyKey')}
                </Button>
                <Button onClick={() => { setShowKeyModal(false); setNewKey(null) }}>
                  <Check className="h-4 w-4 mr-2" />
                  {t('done')}
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Delete Key Confirm */}
        <ConfirmDialog
          open={showDeleteConfirm}
          onClose={() => { setShowDeleteConfirm(false); setDeleteKeyId(null) }}
          onConfirm={confirmDeleteKey}
          title={t('deleteApiKey')}
          message={t('confirmDeleteKey')}
          confirmText={t('delete')}
          variant="destructive"
        />
      </div>
    </Layout>
  )
}

// Need imports
import { useQuery, useMutation } from '@tanstack/react-query'
import { register } from 'react-hook-form'