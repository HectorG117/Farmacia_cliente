import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { TiendaProvider } from './context/TiendaContext';
import { AuthProvider } from './context/AuthContext';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <TiendaProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </TiendaProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
