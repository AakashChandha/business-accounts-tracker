import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

// Wait for electronAPI to be available
function waitForElectronAPI() {
  return new Promise((resolve) => {
    console.log('Waiting for electronAPI...', window.electronAPI);
    
    if (window.electronAPI) {
      console.log('electronAPI already available');
      resolve();
      return;
    }
    
    let attempts = 0;
    const maxAttempts = 100; // 10 seconds max wait
    
    const checkInterval = setInterval(() => {
      attempts++;
      if (window.electronAPI) {
        console.log('electronAPI available after', attempts * 100, 'ms');
        clearInterval(checkInterval);
        resolve();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        console.error('electronAPI not available after waiting', maxAttempts * 100, 'ms');
        console.log('window object:', Object.keys(window));
        // Still render the app, but components will handle the missing API
        resolve();
      }
    }, 100);
  });
}

// Initialize app after electronAPI is available
waitForElectronAPI().then(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});

