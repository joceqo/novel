import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter, createRootRoute, createRoute } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import App from './App'
import Editor from './components/Editor'
import './styles/globals.css'
import './styles/prosemirror.css'
import '../../../packages/headless/node_modules/katex/dist/katex.min.css'
import '../../../packages/headless/src/extensions/multi-file-editor/styles/multi-file-editor.css'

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
