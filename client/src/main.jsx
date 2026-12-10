import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
const CRM = lazy(() => import('./App.jsx'))
const Website = lazy(() => import('./website/premium/main.tsx'))
const params = new URLSearchParams(window.location.search)
const isCRM = window.location.pathname === '/crm' || window.location.pathname.startsWith('/crm/') || window.location.hostname.startsWith('crm.') || params.has('quotationId') || params.has('quotation') || params.has('token')
if (!isCRM) document.body.classList.add('premium-mode')
else {
  document.title = 'BookStayo CRM'
  document.documentElement.classList.add('crm-app')
  const theme = document.querySelector('meta[name="theme-color"]') || document.createElement('meta')
  theme.setAttribute('name', 'theme-color')
  theme.setAttribute('content', '#f8fafc')
  if (!theme.parentNode) document.head.appendChild(theme)
  const apple = document.querySelector('meta[name="apple-mobile-web-app-capable"]') || document.createElement('meta')
  apple.setAttribute('name', 'apple-mobile-web-app-capable')
  apple.setAttribute('content', 'yes')
  if (!apple.parentNode) document.head.appendChild(apple)
}
const App = () => <Suspense fallback={<div className="startup-loader" role="status" aria-label="Loading"><span className="startup-loader__spinner" aria-hidden="true" /></div>}>{isCRM ? <CRM /> : <Website />}</Suspense>
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 seconds
      retry: (failureCount, error) => {
        if (error?.status >= 400 && error.status < 500) return false;
        return failureCount < 1;
      }
    }
  }
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
)
