import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

if (root.firstElementChild) {
  // Production HTML is prerendered. Let the browser paint it first, then hydrate,
  // so hydration work never delays the first paint on a slow phone.
  requestAnimationFrame(() => setTimeout(() => hydrateRoot(root, app), 0))
} else {
  // Dev server: nothing prerendered.
  createRoot(root).render(app)
}
