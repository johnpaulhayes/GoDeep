// Generate UUID for notes and conversations
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Get API key from storage
async function getApiKey() {
  try {
    const result = await chrome.storage.sync.get('anthropic_api_key');
    return result.anthropic_api_key || null;
  } catch (error) {
    console.error('Error getting API key:', error);
    return null;
  }
}

// Test API key validity
async function testApiKey() {
  try {
    const apiKey = await getApiKey();

    if (!apiKey) {
      return { success: false, error: 'No API key found' };
    }

    // Make a minimal API call to test the key
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'test' }]
      })
    });

    if (response.ok) {
      return { success: true };
    } else {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error?.message || `HTTP ${response.status}: Invalid API key`
      };
    }
  } catch (error) {
    console.error('Error testing API key:', error);
    return {
      success: false,
      error: error.message || 'Network error - check your connection'
    };
  }
}

// Save note to storage
async function saveNote(noteData) {
  try {
    const { notes = [] } = await chrome.storage.local.get('notes');

    const note = {
      id: generateUUID(),
      timestamp: Date.now(),
      ...noteData
    };

    notes.push(note);
    await chrome.storage.local.set({ notes });

    return { success: true, note };
  } catch (error) {
    console.error('Error saving note:', error);
    return { success: false, error: error.message };
  }
}

// Save conversation to storage
async function saveConversation(conversationData) {
  try {
    const { conversations = [] } = await chrome.storage.local.get('conversations');

    // Check if conversation already exists
    const existingIndex = conversations.findIndex(c => c.id === conversationData.id);

    if (existingIndex >= 0) {
      // Update existing conversation
      conversations[existingIndex] = {
        ...conversations[existingIndex],
        ...conversationData,
        lastUpdated: Date.now()
      };
    } else {
      // Create new conversation
      const conversation = {
        id: conversationData.id || generateUUID(),
        timestamp: Date.now(),
        lastUpdated: Date.now(),
        ...conversationData
      };
      conversations.push(conversation);
    }

    await chrome.storage.local.set({ conversations });
    return { success: true };
  } catch (error) {
    console.error('Error saving conversation:', error);
    return { success: false, error: error.message };
  }
}

// Call Claude API
async function callClaudeAPI(userMessage, selectedText, context, conversationHistory, url, pageTitle) {
  try {
    const apiKey = await getApiKey();

    if (!apiKey) {
      return {
        success: false,
        error: 'No API key configured. Please set your Anthropic API key in the extension options.'
      };
    }

    // Build system prompt with context
    const systemPrompt = `You are a helpful AI assistant analyzing webpage content.

Selected text: "${selectedText}"

Context before:
${context.before || '(No context before)'}

Context after:
${context.after || '(No context after)'}

Page URL: ${url}
Page Title: ${pageTitle}

Answer questions about this content clearly and concisely.`;

    // Build messages array - filter to only include role and content (API doesn't accept timestamp)
    const messages = conversationHistory && conversationHistory.length > 0
      ? conversationHistory.map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      : [];

    // Add current user message
    messages.push({
      role: 'user',
      content: userMessage
    });

    // Call Anthropic Messages API
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 1024,
        system: systemPrompt,
        messages: messages
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || `API error: ${response.status}`);
    }

    const data = await response.json();

    // Extract assistant message
    const assistantMessage = data.content[0].text;

    return {
      success: true,
      message: assistantMessage
    };

  } catch (error) {
    console.error('Error calling Claude API:', error);
    return {
      success: false,
      error: error.message || 'Failed to call Claude API'
    };
  }
}

// Delete note from storage
async function deleteNote(noteId) {
  try {
    const { notes = [] } = await chrome.storage.local.get('notes');
    const updatedNotes = notes.filter(note => note.id !== noteId);
    await chrome.storage.local.set({ notes: updatedNotes });
    return { success: true };
  } catch (error) {
    console.error('Error deleting note:', error);
    return { success: false, error: error.message };
  }
}

// Delete conversation from storage
async function deleteConversation(conversationId) {
  try {
    const { conversations = [] } = await chrome.storage.local.get('conversations');
    const updatedConversations = conversations.filter(c => c.id !== conversationId);
    await chrome.storage.local.set({ conversations: updatedConversations });
    return { success: true };
  } catch (error) {
    console.error('Error deleting conversation:', error);
    return { success: false, error: error.message };
  }
}

// Get blocked domains and URLs
async function getBlockedList() {
  try {
    const result = await chrome.storage.sync.get({
      blockedDomains: [],
      blockedUrls: []
    });
    return result;
  } catch (error) {
    console.error('Error getting blocked list:', error);
    return { blockedDomains: [], blockedUrls: [] };
  }
}

// Add domain to blocked list
async function blockDomain(domain) {
  try {
    const { blockedDomains = [] } = await chrome.storage.sync.get('blockedDomains');
    if (!blockedDomains.includes(domain)) {
      blockedDomains.push(domain);
      await chrome.storage.sync.set({ blockedDomains });
    }
    return { success: true };
  } catch (error) {
    console.error('Error blocking domain:', error);
    return { success: false, error: error.message };
  }
}

// Add URL to blocked list
async function blockUrl(url) {
  try {
    const { blockedUrls = [] } = await chrome.storage.sync.get('blockedUrls');
    if (!blockedUrls.includes(url)) {
      blockedUrls.push(url);
      await chrome.storage.sync.set({ blockedUrls });
    }
    return { success: true };
  } catch (error) {
    console.error('Error blocking URL:', error);
    return { success: false, error: error.message };
  }
}

// Remove domain from blocked list
async function unblockDomain(domain) {
  try {
    const { blockedDomains = [] } = await chrome.storage.sync.get('blockedDomains');
    const updated = blockedDomains.filter(d => d !== domain);
    await chrome.storage.sync.set({ blockedDomains: updated });
    return { success: true };
  } catch (error) {
    console.error('Error unblocking domain:', error);
    return { success: false, error: error.message };
  }
}

// Remove URL from blocked list
async function unblockUrl(url) {
  try {
    const { blockedUrls = [] } = await chrome.storage.sync.get('blockedUrls');
    const updated = blockedUrls.filter(u => u !== url);
    await chrome.storage.sync.set({ blockedUrls: updated });
    return { success: true };
  } catch (error) {
    console.error('Error unblocking URL:', error);
    return { success: false, error: error.message };
  }
}

// Message listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  (async () => {
    try {
      switch (request.action) {
        case 'saveNote':
          const noteResult = await saveNote({
            url: request.url,
            pageTitle: request.pageTitle,
            selectedText: request.selectedText,
            context: request.context
          });
          sendResponse(noteResult);
          break;

        case 'callClaudeAPI':
          const apiResult = await callClaudeAPI(
            request.userMessage,
            request.selectedText,
            request.context,
            request.conversationHistory,
            request.url,
            request.pageTitle
          );
          sendResponse(apiResult);
          break;

        case 'saveConversation':
          const convResult = await saveConversation(request.conversation);
          sendResponse(convResult);
          break;

        case 'getNotes':
          const { notes = [] } = await chrome.storage.local.get('notes');
          sendResponse({ success: true, notes });
          break;

        case 'getConversations':
          const { conversations = [] } = await chrome.storage.local.get('conversations');
          sendResponse({ success: true, conversations });
          break;

        case 'deleteNote':
          const deleteNoteResult = await deleteNote(request.noteId);
          sendResponse(deleteNoteResult);
          break;

        case 'deleteConversation':
          const deleteConvResult = await deleteConversation(request.conversationId);
          sendResponse(deleteConvResult);
          break;

        case 'getApiKey':
          const apiKey = await getApiKey();
          sendResponse({ success: true, hasApiKey: !!apiKey });
          break;

        case 'testApiKey':
          const testResult = await testApiKey();
          sendResponse(testResult);
          break;

        case 'getBlockedList':
          const blockedList = await getBlockedList();
          sendResponse({ success: true, ...blockedList });
          break;

        case 'blockDomain':
          const blockDomainResult = await blockDomain(request.domain);
          sendResponse(blockDomainResult);
          break;

        case 'blockUrl':
          const blockUrlResult = await blockUrl(request.url);
          sendResponse(blockUrlResult);
          break;

        case 'unblockDomain':
          const unblockDomainResult = await unblockDomain(request.domain);
          sendResponse(unblockDomainResult);
          break;

        case 'unblockUrl':
          const unblockUrlResult = await unblockUrl(request.url);
          sendResponse(unblockUrlResult);
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Error in message handler:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();

  return true; // Keep message channel open for async response
});
