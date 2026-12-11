'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { handleOAuthCallback } from '@/lib/auth/supabase-auth'

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="auth-shell flex min-h-screen items-center justify-center bg-canvas p-4">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-accent mx-auto" />
          <p className="text-sm text-ink/60">Signing you in...</p>
        </div>
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  )
}

function AuthCallbackContent() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isProcessing, setIsProcessing] = useState(true)

  useEffect(() => {
    processCallback()
  }, [])

  async function processCallback() {
    try {
      const result = await handleOAuthCallback()

      if (!result.success) {
        setError(result.error?.message || 'Authentication failed')
        setTimeout(() => {
          router.push(`/login?error=${encodeURIComponent(result.error?.message || 'Authentication failed')}`)
        }, 2000)
        return
      }

      if (result.redirectUrl === '/setup-profile') {
        const intent = window.localStorage.getItem('chess-library-auth-intent')
        window.localStorage.removeItem('chess-library-auth-intent')
        // New user: go directly to profile setup; success animation plays after they submit
        router.replace(`/setup-profile?mode=${intent === 'login' ? 'login' : 'signup'}`)
      } else {
        window.localStorage.removeItem('chess-library-auth-intent')
        // Returning user: show success animation, then go to the final destination
        router.replace(`/login/success?next=${encodeURIComponent(result.redirectUrl)}`)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed'
      setError(message)
      setTimeout(() => {
        router.push(`/login?error=${encodeURIComponent(message)}`)
      }, 2000)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="auth-shell flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="text-center">
        {isProcessing ? (
          <>
            <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-accent mx-auto" />
            <p className="text-sm text-ink/60">Signing you in...</p>
          </>
        ) : error ? (
          <>
            <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-4 text-sm text-error max-w-sm">
              <p className="font-medium">Authentication Error</p>
              <p className="mt-1 text-xs">{error}</p>
            </div>
            <p className="text-xs text-ink/40 mt-4">Redirecting to login...</p>
          </>
        ) : (
          <>
            <div className="mb-4 text-lg text-accent">✓</div>
            <p className="text-sm text-ink/60">Redirecting...</p>
          </>
        )}
      </div>
    </div>
  )
}
