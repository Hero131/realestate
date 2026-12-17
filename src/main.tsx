import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = document.getElementById('root')!

if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
  createRoot(root).render(
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-semibold">Site configuration missing</h1>
        <p className="mt-4 text-xl text-stone-600">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> as
          Cloudflare <strong>build</strong> environment variables, then redeploy.
          Runtime Worker secrets are not available to this Vite app.
        </p>
      </div>
    </div>,
  )
} else {
  Promise.all([
    import('react-router-dom'),
    import('./contexts/AuthContext'),
    import('./App'),
  ]).then(([{ BrowserRouter }, { AuthProvider }, { default: App }]) => {
    createRoot(root).render(
      <StrictMode>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </StrictMode>,
    )
  })
}
