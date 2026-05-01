'use strict';

// This script runs on http://localhost:3000
console.log('Nexious PassChain Content Script Active');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'PC_GET_ENTRIES') {
    // Send a message to the window (React App)
    window.postMessage({ type: 'PC_REQ_VAULT_FROM_EXTENSION' }, window.location.origin);
    
    // Listen for the response from the window
    const handler = (event) => {
      // Only accept messages from our own origin
      if (event.origin !== window.location.origin) return;

      if (event.data.type === 'PC_RESP_VAULT_TO_EXTENSION') {
        window.removeEventListener('message', handler);
        sendResponse({ entries: event.data.entries });
      }
    };
    window.addEventListener('message', handler);
    return true; // Keep channel open for async response
  }
});
