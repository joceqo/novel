import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter, createRootRoute, createRoute } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import App from './App'
import Editor from './components/Editor'
import { preloadWhisperOnIdle } from 'novel'
import './styles/globals.css'
import './styles/prosemirror.css'
import '../../../packages/headless/node_modules/katex/dist/katex.min.css'
import '../../../packages/headless/src/extensions/multi-file-editor/styles/multi-file-editor.css'
import "novel/styles.css";

// Register service worker for Whisper model caching
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw-whisper.js').then((reg) => {
    console.log('[App] Whisper service worker registered:', reg.scope)
  }).catch((err) => {
    console.warn('[App] Service worker registration failed:', err)
  })
}

// Preload Whisper small model when browser is idle (~466MB, multilingual, good speed/accuracy balance)
preloadWhisperOnIdle({
  model: 'small',
  onProgress: (progress, status) => {
    console.log(`[Whisper Preload] ${progress}% - ${status}`)
  },
  onComplete: () => {
    console.log('[Whisper Preload] Model ready!')
  },
  onError: (err) => {
    console.warn('[Whisper Preload] Failed:', err.message)
  },
})

const rootRoute = createRootRoute({
  component: () => (
    <>
      <App />
      <TanStackRouterDevtools />
    </>
  ),
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: function Index() {
    return (
      <div>
        <h2>Novel Editor Demo</h2>
        <p style={{ marginBottom: '20px' }}>
          A Notion-style WYSIWYG editor running in Vite + TanStack Router
        </p>
        <Editor />
      </div>
    )
  },
})

const routeTree = rootRoute.addChildren([indexRoute])

const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
)
