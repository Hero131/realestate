import { FormEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { EyeIcon, EyeOffIcon } from '@/components/admin/AdminIcons'
import { Button, Card, Field, Input } from '@/components/ui'

export function LoginPage() {
  const { session, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [brokerId, setBrokerId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? '/admin'

  if (session) {
    return <Navigate to={redirectTo} replace />
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await signIn(brokerId, password)
      navigate(redirectTo, { replace: true })
    } catch {
      setError('Wrong ID or password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 py-10">
      <Card padding="lg" className="w-full max-w-md">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--primary)]">
          Broker Login
        </h1>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <Field label="Broker ID" htmlFor="broker-id">
            <Input
              id="broker-id"
              type="text"
              required
              value={brokerId}
              onChange={(event) => setBrokerId(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              className="min-h-[56px]"
            />
          </Field>

          <Field label="Password" htmlFor="broker-password">
            <div className="relative">
              <Input
                id="broker-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                className="min-h-[56px] pr-14"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="pressable absolute top-1/2 right-1.5 inline-flex h-[48px] w-[48px] -translate-y-1/2 items-center justify-center rounded-[12px] text-[var(--muted)] hover:bg-[#F3EFE8] hover:text-[var(--ink)]"
              >
                {showPassword ? (
                  <EyeOffIcon className="h-5 w-5" />
                ) : (
                  <EyeIcon className="h-5 w-5" />
                )}
              </button>
            </div>
          </Field>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-[14px] border border-[#F5C2C0] bg-[var(--danger-bg)] px-4 py-3 text-[16px] font-semibold text-[var(--danger)]"
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-11a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V8a1 1 0 0 1 1-1Zm0 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{error}</span>
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="xl"
            fullWidth
            disabled={submitting}
          >
            {submitting ? 'Logging in…' : 'LOGIN'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
