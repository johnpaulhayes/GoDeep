// DOM elements
const apiKeyInput = document.getElementById('apiKey');
const rememberPosition = document.getElementById('rememberPosition');
const testApiBtn = document.getElementById('testApiBtn');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const saveBtn = document.getElementById('saveBtn');
const status = document.getElementById('status');
const blockedDomainsList = document.getElementById('blockedDomainsList');
const blockedDomainsEmpty = document.getElementById('blockedDomainsEmpty');
const newDomainInput = document.getElementById('newDomain');
const addDomainBtn = document.getElementById('addDomainBtn');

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
      rememberPosition: true,
      blockedDomains: []
    });

    apiKeyInput.value = result.anthropic_api_key;
    rememberPosition.checked = result.rememberPosition;

    // Load blocked domains
    renderBlockedDomains(result.blockedDomains);
  } catch (error) {
    showStatus('Failed to load settings: ' + error.message, true);
  }
}

// Render blocked domains list
function renderBlockedDomains(domains) {
  if (domains.length === 0) {
    blockedDomainsList.innerHTML = '';
    blockedDomainsEmpty.classList.add('show');
    return;
  }

  blockedDomainsEmpty.classList.remove('show');
  blockedDomainsList.innerHTML = domains.map(domain => `
    <div class="blocked-item">
      <div class="blocked-item-text">${domain}</div>
      <button class="unblock-btn" data-domain="${domain}">Unblock</button>
    </div>
  `).join('');

  // Attach unblock listeners
  blockedDomainsList.querySelectorAll('.unblock-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const domain = btn.getAttribute('data-domain');
      await unblockDomain(domain);
    });
  });
}

// Unblock domain
async function unblockDomain(domain) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'unblockDomain',
      domain
    });

    if (response.success) {
      showStatus(`✓ Unblocked ${domain}`);
      // Reload settings to update UI
      await loadSettings();
    }
  } catch (error) {
    showStatus('Failed to unblock domain: ' + error.message, true);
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

// Add domain to blocked list
async function addDomain() {
  const domain = newDomainInput.value.trim().toLowerCase();

  if (!domain) {
    showStatus('Enter a domain name', true);
    return;
  }

  // Clean up domain (remove protocol, www, trailing slash)
  const cleanDomain = domain
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');

  if (!cleanDomain) {
    showStatus('Invalid domain name', true);
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'blockDomain',
      domain: cleanDomain
    });

    if (response.success) {
      showStatus(`✓ Blocked ${cleanDomain}`);
      newDomainInput.value = '';
      await loadSettings();
    } else {
      showStatus('Failed to add domain', true);
    }
  } catch (error) {
    showStatus('Error: ' + error.message, true);
  }
}

// Event listeners
saveBtn.addEventListener('click', saveSettings);
testApiBtn.addEventListener('click', testApiKey);
toggleApiKeyBtn.addEventListener('click', toggleApiKeyVisibility);
addDomainBtn.addEventListener('click', addDomain);

// Allow Enter key in API key input to trigger save
apiKeyInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveSettings();
  }
});

// Allow Enter key in domain input to add domain
newDomainInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    addDomain();
  }
});

// Initialize
loadSettings();
