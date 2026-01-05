// DOM elements
const apiKeyInput = document.getElementById('apiKey');
const rememberPosition = document.getElementById('rememberPosition');
const testApiBtn = document.getElementById('testApiBtn');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const saveBtn = document.getElementById('saveBtn');
const status = document.getElementById('status');

// Show status message
function showStatus(message, isError = false) {
  status.textContent = message;
  status.className = `status ${isError ? 'error' : 'success'}`;
  status.style.display = 'block';

  setTimeout(() => {
    status.style.display = 'none';
  }, 4000);
}

// Load settings
async function loadSettings() {
  try {
    const result = await chrome.storage.sync.get({
      anthropic_api_key: '',
      rememberPosition: true
    });

    apiKeyInput.value = result.anthropic_api_key;
    rememberPosition.checked = result.rememberPosition;
  } catch (error) {
    showStatus('Failed to load settings: ' + error.message, true);
  }
}

// Save settings
async function saveSettings() {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    showStatus('API key is required', true);
    return;
  }

  // Basic API key validation (starts with sk-ant-)
  if (!apiKey.startsWith('sk-ant-')) {
    showStatus('Invalid API key format. Key should start with "sk-ant-"', true);
    return;
  }

  try {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    await chrome.storage.sync.set({
      anthropic_api_key: apiKey,
      rememberPosition: rememberPosition.checked
    });

    showStatus('Settings saved successfully!');
  } catch (error) {
    showStatus('Failed to save settings: ' + error.message, true);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Settings';
  }
}

// Test API key connection
async function testApiKey() {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    showStatus('Enter an API key first', true);
    return;
  }

  if (!apiKey.startsWith('sk-ant-')) {
    showStatus('Invalid API key format. Key should start with "sk-ant-"', true);
    return;
  }

  testApiBtn.disabled = true;
  testApiBtn.textContent = 'Testing...';

  try {
    // Save the API key temporarily so background worker can use it
    await chrome.storage.sync.set({ anthropic_api_key: apiKey });

    // Send test request to background worker (which can properly call the API)
    const response = await chrome.runtime.sendMessage({
      action: 'testApiKey'
    });

    if (response.success) {
      showStatus('✓ API key is valid! Connection successful.');
    } else {
      showStatus(`API Error: ${response.error}`, true);
    }
  } catch (err) {
    showStatus(`Connection failed: ${err.message}`, true);
  } finally {
    testApiBtn.disabled = false;
    testApiBtn.textContent = 'Test Connection';
  }
}

// Toggle API key visibility
function toggleApiKeyVisibility() {
  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleApiKeyBtn.textContent = 'Hide';
  } else {
    apiKeyInput.type = 'password';
    toggleApiKeyBtn.textContent = 'Show';
  }
}

// Event listeners
saveBtn.addEventListener('click', saveSettings);
testApiBtn.addEventListener('click', testApiKey);
toggleApiKeyBtn.addEventListener('click', toggleApiKeyVisibility);

// Allow Enter key in API key input to trigger save
apiKeyInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveSettings();
  }
});

// Initialize
loadSettings();
