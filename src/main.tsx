import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { initFlowConfig } from './flow/config.ts'

initFlowConfig();

createRoot(document.getElementById("root")!).render(<App />);
