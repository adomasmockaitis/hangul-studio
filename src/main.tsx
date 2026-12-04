import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AccountProvider } from './account'
import { ToastProvider } from './components/Toasts'
import { ConfirmProvider } from './components/ui'
import { initAppStorage } from './lib/storage'
import { AppProvider } from './store'

// Daten zuerst aus IndexedDB in den Arbeitsspeicher laden, danach die Oberfläche starten
void initAppStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProvider>
        <ToastProvider>
          <AccountProvider>
            <ConfirmProvider>
              <App />
            </ConfirmProvider>
          </AccountProvider>
        </ToastProvider>
      </AppProvider>
    </StrictMode>,
  )
})
