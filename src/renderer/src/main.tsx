import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import App from './App'
import './assets/main.css'

createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>)
