import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { MatchSocketProvider } from './context/MatchSocketContext.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <MatchSocketProvider matchId="demo">
          <App />
        </MatchSocketProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
