import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { ExtensionPage } from './components'

const isExtensionPage = window.location.pathname.replace(/\/$/, '') === '/extension'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isExtensionPage ? <ExtensionPage /> : <App />}
  </StrictMode>,
)
