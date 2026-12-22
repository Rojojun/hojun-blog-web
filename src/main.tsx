import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startAnalytics } from './analytics'

const initial = JSON.parse(document.getElementById('initial-data')?.textContent || '{}')

startAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App initial={initial} />
  </StrictMode>,
)
