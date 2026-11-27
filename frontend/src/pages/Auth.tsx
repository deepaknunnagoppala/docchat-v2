import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Mail, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button, Input, Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '../components/ui'
import { useAuthStore } from '../stores/authStore'
import { useTranslation } from 'react-i18next'
import { useNavigate, useLocation } from 'react-router-dom'
import { cn } from '../utils/helpers'

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
})

const registerSchema = z.object({
  full_name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
})

type LoginForm = z.infer<typeof loginSchema>
type RegisterForm = z.infer<typeof registerSchema>

export function Auth() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register } = useAuthStore()

  const [isLogin, setIsLogin] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Login form
  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onLoginSubmit = async (data: LoginForm) => {
    try {
      await login(data.email, data.password)
      navigate('/')
    } catch (error) {
      // Error handled in store
    }
  }

  // Register form
  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: '', email: '', password: '', confirmPassword: '' },
  })

  const onRegisterSubmit = async (data: RegisterForm) => {
    try {
      await register(data.email, data.password, data.full_name)
      navigate('/')
    } catch (error) {
      // Error handled in store
    }
  }

  const switchMode = () => {
    setIsLogin(!isLogin)
    loginForm.reset()
    registerForm.reset()
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-full bg-primary/10 text-primary w-12 h-12 flex items-center justify-center">
            <span className="text-3xl">📚</span>
          </div>
          <CardTitle className="text-2xl">{isLogin ? t('signIn') : t('signUp')}</CardTitle>
          <CardDescription>
            {isLogin ? t('welcomeBack') : t('createAccount')}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {isLogin ? (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
              <Input
                {...loginForm.register('email')}
                label={t('email')}
                type="email"
                placeholder={t('email')}
                error={loginForm.formState.errors.email?.message}
                leftIcon={<Mail className="h-4 w-4" />}
              />
              <div className="relative">
                <Input
                  {...loginForm.register('password')}
                  label={t('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('password')}
                  error={loginForm.formState.errors.password?.message}
                  leftIcon={<Lock className="h-4 w-4" />}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <Button type="submit" className="w-full" disabled={loginForm.formState.isSubmitting}>
                {loginForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    {t('loggingIn')}
                  </>
                ) : (
                  t('signIn')
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
              <Input
                {...registerForm.register('full_name')}
                label={t('fullName')}
                placeholder={t('fullName')}
                error={registerForm.formState.errors.full_name?.message}
                leftIcon={<User className="h-4 w-4" />}
              />
              <Input
                {...registerForm.register('email')}
                label={t('email')}
                type="email"
                placeholder={t('email')}
                error={registerForm.formState.errors.email?.message}
                leftIcon={<Mail className="h-4 w-4" />}
              />
              <div className="relative">
                <Input
                  {...registerForm.register('password')}
                  label={t('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('password')}
                  error={registerForm.formState.errors.password?.message}
                  leftIcon={<Lock className="h-4 w-4" />}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="relative">
                <Input
                  {...registerForm.register('confirmPassword')}
                  label={t('confirmPassword')}
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder={t('confirmPassword')}
                  error={registerForm.formState.errors.confirmPassword?.message}
                  leftIcon={<Lock className="h-4 w-4" />}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <Button type="submit" className="w-full" disabled={registerForm.formState.isSubmitting}>
                {registerForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    {t('registering')}
                  </>
                ) : (
                  t('signUp')
                )}
              </Button>
            </form>
          )}

          {useAuthStore.getState().error && (
            <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {useAuthStore.getState().error}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <button onClick={switchMode} className="text-sm text-primary hover:underline">
            {isLogin ? t('noAccount') : t('hasAccount')} {' '}
            <span className="font-medium">{isLogin ? t('signUp') : t('signIn')}</span>
          </button>
          <p className="text-xs text-muted-foreground text-center">
            {t('byContinuing')}
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}