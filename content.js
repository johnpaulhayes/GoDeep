// State management
let chatPopup = null;
let currentSelection = null;
let debounceTimer = null;
let conversationId = null;
let messages = [];
let persistentHighlights = [];
let blockedCache = null;

// Check if current domain is blocked
async function checkIfBlocked() {
  try {
    // Get blocked list from storage
    const response = await chrome.runtime.sendMessage({ action: 'getBlockedList' });
    if (!response.success) return false;

    const { blockedDomains = [] } = response;
    const currentDomain = window.location.hostname.replace(/^www\./, '');

    // Check domain match
    if (blockedDomains.includes(currentDomain)) {
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error checking blocked status:', error);
    return false;
  }
}

// Initialize content script
function init() {
  attachSelectionListener();
  attachDocumentClickListener();

  // Load and highlight saved notes for this page
  setTimeout(() => {
    loadSavedHighlights();
  }, 1000); // Wait for page to fully load
}

// Attach text selection listener
function attachSelectionListener() {
  document.addEventListener('mouseup', (e) => {
    // Debounce selection handling
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      handleTextSelection(e);
    }, 100);
  });
}

// Handle text selection
async function handleTextSelection(event) {
  const selection = window.getSelection();
  const selectedText = selection.toString().trim();

  // Don't show popup if selection is too short or if clicking inside popup
  if (selectedText.length < 10 || event.target.closest('#claude-chat-popup-container')) {
    return;
  }

  if (selectedText.length > 0) {
    // Check if current URL/domain is blocked
    const isBlocked = await checkIfBlocked();
    if (isBlocked) {
      console.log('🚫 GoDeep blocked on this page');
      return;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    currentSelection = {
      text: selectedText,
      range: range.cloneRange()
    };

    // Show chat popup immediately near selection
    showChatPopup(rect);
  } else {
    closeChatPopup();
  }
}

// Show chat popup near selection
function showChatPopup(selectionRect) {
  // Close existing popup if any
  if (chatPopup) {
    closeChatPopup();
  }

  // Extract context
  const context = extractContext(currentSelection.range);

  // Create popup container
  const container = document.createElement('div');
  container.id = 'claude-chat-popup-container';
  container.style.cssText = 'all: initial; position: absolute; z-index: 2147483647;';

  // Calculate position (near selection, with boundary checks)
  const position = calculatePopupPosition(selectionRect);
  container.style.left = `${position.x}px`;
  container.style.top = `${position.y}px`;

  // Create shadow root for isolation
  const shadow = container.attachShadow({ mode: 'open' });

  // Create popup HTML
  shadow.innerHTML = createChatPopupHTML(currentSelection.text);

  document.body.appendChild(container);

  // Initialize chat functionality
  initializeChatPopup(shadow, currentSelection.text, context);

  chatPopup = { container, shadow };

  // Focus input after a brief delay
  setTimeout(() => {
    const input = shadow.getElementById('chatInput');
    if (input) input.focus();
  }, 100);
}

// Calculate popup position near selection
function calculatePopupPosition(rect) {
  const popupWidth = 380;
  const popupHeight = 350;
  const padding = 10;

  let x = rect.left + window.scrollX;
  let y = rect.bottom + window.scrollY + padding;

  // Boundary checks - keep popup on screen
  if (x + popupWidth > window.innerWidth + window.scrollX) {
    x = window.innerWidth + window.scrollX - popupWidth - padding;
  }
  if (x < window.scrollX + padding) {
    x = window.scrollX + padding;
  }

  if (y + popupHeight > window.innerHeight + window.scrollY) {
    // Show above selection if no room below
    y = rect.top + window.scrollY - popupHeight - padding;
  }
  if (y < window.scrollY + padding) {
    y = window.scrollY + padding;
  }

  return { x, y };
}

// Create chat popup HTML
function createChatPopupHTML(selectedText) {
  const truncatedText = selectedText.length > 150 ? selectedText.substring(0, 150) + '...' : selectedText;

  return `
    <style>
      ${getChatPopupStyles()}
    </style>
    <div class="chat-popup" id="chatPopup">
      <div class="popup-header">
        <div class="selected-text">${escapeHtml(truncatedText)}</div>
        <div class="header-actions">
          <button id="blockBtn" class="icon-btn" title="Block GoDeep on this site">🚫</button>
          <button id="positionBtn" class="icon-btn" title="Move to right side">📌</button>
          <button id="saveBtn" class="icon-btn" title="Save note">💾</button>
          <button id="closeBtn" class="icon-btn" title="Close">×</button>
        </div>
      </div>
      <div class="messages-container" id="messagesContainer">
        <div class="assistant-message">Ask me anything about this text!</div>
      </div>
      <div class="input-container">
        <textarea id="chatInput" placeholder="Type your question..." rows="2"></textarea>
        <button id="sendBtn" class="send-btn">
          <span>Send</span>
        </button>
      </div>
    </div>
  `;
}

// Get chat popup styles
function getChatPopupStyles() {
  return `
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .chat-popup {
      width: 380px;
      max-height: 500px;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
      display: flex;
      flex-direction: column;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      border: 1px solid #e1e4e8;
      overflow: hidden;
    }

    .popup-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 12px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }

    .selected-text {
      flex: 1;
      color: white;
      font-size: 13px;
      line-height: 1.4;
      max-height: 60px;
      overflow-y: auto;
      padding-right: 8px;
    }

    .header-actions {
      display: flex;
      gap: 4px;
      flex-shrink: 0;
    }

    .icon-btn {
      background: rgba(255,255,255,0.2);
      border: none;
      color: white;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }

    .icon-btn:hover {
      background: rgba(255,255,255,0.3);
    }

    .messages-container {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      background: #f8f9fa;
      min-height: 120px;
      max-height: 300px;
    }

    .assistant-message,
    .user-message {
      margin-bottom: 10px;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 14px;
      line-height: 1.5;
      max-width: 90%;
      word-wrap: break-word;
    }

    .user-message {
      background: #667eea;
      color: white;
      margin-left: auto;
      border-bottom-right-radius: 3px;
    }

    .assistant-message {
      background: white;
      border: 1px solid #e1e4e8;
      color: #2d3748;
      border-bottom-left-radius: 3px;
    }

    /* Markdown formatting in assistant messages */
    .assistant-message strong {
      font-weight: 600;
      color: #1a202c;
    }

    .assistant-message em {
      font-style: italic;
    }

    .assistant-message code {
      background: #f3f4f6;
      padding: 2px 6px;
      border-radius: 3px;
      font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
      font-size: 13px;
      color: #e83e8c;
    }

    .assistant-message pre {
      background: #f8f9fa;
      border: 1px solid #e1e4e8;
      border-radius: 6px;
      padding: 12px;
      overflow-x: auto;
      margin: 8px 0;
    }

    .assistant-message pre code {
      background: none;
      padding: 0;
      color: #2d3748;
      font-size: 13px;
      display: block;
      white-space: pre;
    }

    .assistant-message a {
      color: #667eea;
      text-decoration: underline;
    }

    .assistant-message a:hover {
      color: #5568d3;
    }

    .assistant-message ul,
    .assistant-message ol {
      margin: 8px 0;
      padding-left: 24px;
    }

    .assistant-message li {
      margin: 4px 0;
    }

    .assistant-message h1,
    .assistant-message h2,
    .assistant-message h3 {
      margin: 12px 0 8px 0;
      font-weight: 600;
      color: #1a202c;
    }

    .assistant-message h1 {
      font-size: 18px;
    }

    .assistant-message h2 {
      font-size: 16px;
    }

    .assistant-message h3 {
      font-size: 14px;
    }

    .assistant-message p {
      margin: 8px 0;
    }

    .loading-message {
      background: white;
      border: 1px solid #e1e4e8;
      color: #6c757d;
      font-style: italic;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 14px;
    }

    .input-container {
      padding: 12px;
      background: white;
      border-top: 1px solid #e1e4e8;
      display: flex;
      gap: 8px;
      align-items: flex-end;
    }

    #chatInput {
      flex: 1;
      border: 2px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 14px;
      font-family: inherit;
      resize: none;
      max-height: 100px;
      transition: border-color 0.2s;
    }

    #chatInput:focus {
      outline: none;
      border-color: #667eea;
    }

    .send-btn {
      background: #667eea;
      color: white;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
      white-space: nowrap;
      height: 36px;
    }

    .send-btn:hover:not(:disabled) {
      background: #5568d3;
    }

    .send-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    /* Scrollbar */
    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    ::-webkit-scrollbar-track {
      background: transparent;
    }

    ::-webkit-scrollbar-thumb {
      background: #cbd5e0;
      border-radius: 3px;
    }

    ::-webkit-scrollbar-thumb:hover {
      background: #a0aec0;
    }
  `;
}

// Initialize chat popup functionality
function initializeChatPopup(shadow, selectedText, context, existingConversationId = null, existingMessages = null) {
  const chatInput = shadow.getElementById('chatInput');
  const sendBtn = shadow.getElementById('sendBtn');
  const saveBtn = shadow.getElementById('saveBtn');
  const blockBtn = shadow.getElementById('blockBtn');
  const positionBtn = shadow.getElementById('positionBtn');
  const closeBtn = shadow.getElementById('closeBtn');
  const messagesContainer = shadow.getElementById('messagesContainer');

  // Track position state
  let isDocked = false;
  let originalPosition = null;

  // Initialize conversation (use existing or create new)
  conversationId = existingConversationId || generateUUID();
  messages = existingMessages ? [...existingMessages] : [];

  // If loading existing conversation, display previous messages
  console.log('Checking for existing messages:', {
    existingMessages,
    length: existingMessages?.length,
    hasMessages: !!existingMessages && existingMessages.length > 0
  });

  if (existingMessages && existingMessages.length > 0) {
    console.log('Loading existing messages:', existingMessages.length);
    // Clear the initial welcome message
    messagesContainer.innerHTML = '';
    // Add all previous messages
    existingMessages.forEach((msg, i) => {
      console.log(`Adding message ${i}:`, msg.role, msg.content.substring(0, 50));
      addMessage(msg.role, msg.content);
    });
    console.log('All existing messages added to UI');
  } else {
    console.log('No existing messages to load, showing welcome message');
  }

  // Track if note has been saved (if loading existing conversation, it's already saved)
  let noteSaved = existingMessages && existingMessages.length > 0;
  let noteId = null;

  // Send message function
  async function sendMessage() {
    const userMessage = chatInput.value.trim();
    if (!userMessage) return;

    // Clear input and disable button
    chatInput.value = '';
    sendBtn.disabled = true;

    // Add user message to UI
    addMessage('user', userMessage);

    // Show loading
    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'loading-message';
    loadingMsg.textContent = 'Claude is thinking...';
    messagesContainer.appendChild(loadingMsg);
    scrollToBottom();

    try {
      // Check API key first
      const keyCheck = await chrome.runtime.sendMessage({ action: 'getApiKey' });

      if (!keyCheck.hasApiKey) {
        loadingMsg.remove();
        addMessage('assistant', '⚠️ Please configure your API key in settings first.');
        sendBtn.disabled = false;
        return;
      }

      // Auto-save conversation on first message (if not already saved)
      // Don't save a separate note - the conversation itself is the saved item
      if (!noteSaved) {
        noteSaved = true;
        // Create highlight on page immediately as a conversation (will be saved with first message below)
        createLiveHighlight(selectedText, 'conversation', {
          id: conversationId,
          selectedText,
          context,
          messages: [],
          url: window.location.href,
          pageTitle: document.title
        });
      }

      // Send to background
      const response = await chrome.runtime.sendMessage({
        action: 'callClaudeAPI',
        userMessage,
        selectedText,
        context,
        conversationHistory: messages,
        url: window.location.href,
        pageTitle: document.title
      });

      loadingMsg.remove();

      if (response.success) {
        addMessage('assistant', response.message);

        // Update conversation history
        messages.push(
          { role: 'user', content: userMessage, timestamp: Date.now() },
          { role: 'assistant', content: response.message, timestamp: Date.now() }
        );

        // Auto-save conversation
        await chrome.runtime.sendMessage({
          action: 'saveConversation',
          conversation: {
            id: conversationId,
            selectedText,
            context,
            messages,
            url: window.location.href,
            pageTitle: document.title
          }
        });
      } else {
        addMessage('assistant', `❌ Error: ${response.error}`);
      }
    } catch (error) {
      loadingMsg.remove();
      addMessage('assistant', `❌ Error: ${error.message}`);
    } finally {
      sendBtn.disabled = false;
      chatInput.focus();
    }
  }

  function addMessage(type, content) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `${type}-message`;

    // Render markdown for assistant messages, plain text for user
    if (type === 'assistant') {
      msgDiv.innerHTML = markdownToHtml(content);
    } else {
      msgDiv.textContent = content;
    }

    messagesContainer.appendChild(msgDiv);
    scrollToBottom();
  }

  function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  // Event listeners
  sendBtn.addEventListener('click', sendMessage);

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  saveBtn.addEventListener('click', async () => {
    try {
      // Only save as note if this isn't already a conversation
      if (messages.length === 0) {
        const response = await chrome.runtime.sendMessage({
          action: 'saveNote',
          url: window.location.href,
          pageTitle: document.title,
          selectedText,
          context
        });

        if (response.success) {
          showNotification('✓ Note saved!');
          noteSaved = true;
          noteId = response.note.id;

          // Create highlight on page immediately for manual saves
          createLiveHighlight(selectedText, 'note', response.note);
        } else {
          showNotification('❌ Failed to save');
        }
      } else {
        // Already a conversation, just show confirmation
        showNotification('✓ Conversation already saved!');
      }
    } catch (error) {
      showNotification('❌ Error: ' + error.message);
    }
  });

  blockBtn.addEventListener('click', async () => {
    await showBlockOptions();
  });

  positionBtn.addEventListener('click', () => {
    togglePopupPosition();
  });

  closeBtn.addEventListener('click', () => {
    closeChatPopup();
  });

  // Show block options menu
  async function showBlockOptions() {
    const domain = window.location.hostname.replace(/^www\./, '');

    const confirmed = confirm(
      `Block GoDeep on ${domain}?\n\n` +
      `GoDeep won't appear when you select text on any page from this domain.\n\n` +
      `You can unblock later in Settings.`
    );

    if (confirmed) {
      // Block entire domain
      const response = await chrome.runtime.sendMessage({
        action: 'blockDomain',
        domain
      });

      if (response.success) {
        showNotification(`✓ GoDeep blocked on ${domain}`);
        closeChatPopup();
      }
    }
  }

  // Toggle popup position between contextual and right-docked
  function togglePopupPosition() {
    const container = chatPopup.container;

    if (!isDocked) {
      // Save current position
      originalPosition = {
        left: container.style.left,
        top: container.style.top
      };

      // Move to right side
      container.style.left = '';
      container.style.top = '';
      container.style.position = 'fixed';
      container.style.right = '20px';
      container.style.top = '20px';

      isDocked = true;
      positionBtn.textContent = '↩️';
      positionBtn.title = 'Move back to selection';
    } else {
      // Move back to original position
      container.style.position = 'absolute';
      container.style.right = '';
      container.style.left = originalPosition.left;
      container.style.top = originalPosition.top;

      isDocked = false;
      positionBtn.textContent = '📌';
      positionBtn.title = 'Move to right side';
    }
  }
}

// Extract context around selection
function extractContext(range) {
  try {
    const container = range.commonAncestorContainer;

    // Find meaningful parent (article, main, or body)
    let contextRoot = container;
    while (contextRoot && contextRoot.nodeType !== Node.ELEMENT_NODE) {
      contextRoot = contextRoot.parentNode;
    }

    while (contextRoot && !['ARTICLE', 'MAIN', 'BODY'].includes(contextRoot.nodeName)) {
      contextRoot = contextRoot.parentElement;
    }

    if (!contextRoot) {
      return { before: '', after: '' };
    }

    // Get all text content
    const fullText = contextRoot.textContent;
    const selectionText = range.toString();

    // Find selection position in full text
    const selectionStart = fullText.indexOf(selectionText);

    if (selectionStart === -1) {
      return { before: '', after: '' };
    }

    const selectionEnd = selectionStart + selectionText.length;

    // Extract before and after text
    const beforeText = fullText.substring(0, selectionStart);
    const afterText = fullText.substring(selectionEnd);

    // Get last 500 chars before and first 500 chars after
    const beforeContext = beforeText.slice(-500).trim();
    const afterContext = afterText.slice(0, 500).trim();

    return {
      before: beforeContext,
      after: afterContext
    };
  } catch (error) {
    console.error('Error extracting context:', error);
    return { before: '', after: '' };
  }
}

// Convert markdown to HTML
function markdownToHtml(markdown) {
  let html = markdown;

  // Escape HTML first to prevent XSS
  const tempDiv = document.createElement('div');
  tempDiv.textContent = html;
  html = tempDiv.innerHTML;

  // Code blocks (```code```)
  html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

  // Inline code (`code`)
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold (**text** or __text__)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic (*text* or _text_)
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Links [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Unordered lists (- item or * item)
  html = html.replace(/^[\-\*] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

  // Ordered lists (1. item)
  html = html.replace(/^\d+\.\s(.+)$/gm, '<li>$1</li>');

  // Headers (# H1, ## H2, etc.)
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Line breaks (two spaces or \n\n)
  html = html.replace(/\n\n/g, '<br><br>');
  html = html.replace(/  \n/g, '<br>');

  return html;
}

// Close chat popup
function closeChatPopup() {
  if (chatPopup) {
    chatPopup.container.remove();
    chatPopup = null;
    conversationId = null;
    messages = [];

    // Clear browser text selection
    if (window.getSelection) {
      const selection = window.getSelection();
      if (selection.removeAllRanges) {
        selection.removeAllRanges();
      }
    }
  }
}

// Attach document click listener
function attachDocumentClickListener() {
  document.addEventListener('click', (e) => {
    // Close if clicking outside popup
    if (chatPopup && !e.target.closest('#claude-chat-popup-container')) {
      // Don't close if text is being selected
      const selection = window.getSelection();
      if (!selection.toString().trim()) {
        closeChatPopup();
      }
    }
  });

  // Close on ESC key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && chatPopup) {
      closeChatPopup();
    }
  });
}

// Show notification
function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'claude-notification';
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${message.includes('✓') ? '#d4edda' : '#f8d7da'};
    color: ${message.includes('✓') ? '#155724' : '#721c24'};
    padding: 12px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 500;
    z-index: 2147483647;
    animation: slideIn 0.3s ease;
  `;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// Generate UUID
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Re-fetch full item from storage by ID
async function refetchItemFromStorage(itemId, type) {
  try {
    if (type === 'note') {
      const response = await chrome.runtime.sendMessage({ action: 'getNotes' });
      if (response.success) {
        return response.notes.find(n => n.id === itemId);
      }
    } else if (type === 'conversation') {
      const response = await chrome.runtime.sendMessage({ action: 'getConversations' });
      if (response.success) {
        const conv = response.conversations.find(c => c.id === itemId);
        console.log('Refetched conversation from storage:', {
          id: conv?.id,
          messageCount: conv?.messages?.length,
          hasMessages: !!conv?.messages
        });
        return conv;
      }
    }
    return null;
  } catch (error) {
    console.error('Error refetching item from storage:', error);
    return null;
  }
}

// Load and highlight saved notes for this page
async function loadSavedHighlights() {
  try {
    const currentUrl = window.location.href;

    // Get notes and conversations for this URL
    const [notesResponse, convsResponse] = await Promise.all([
      chrome.runtime.sendMessage({ action: 'getNotes' }),
      chrome.runtime.sendMessage({ action: 'getConversations' })
    ]);

    if (!notesResponse.success || !convsResponse.success) return;

    const notes = (notesResponse.notes || []).filter(n => n.url === currentUrl);
    const conversations = (convsResponse.conversations || []).filter(c => c.url === currentUrl);

    console.log('📚 Loading highlights:', {
      notesCount: notes.length,
      conversationsCount: conversations.length
    });

    // IMPORTANT: Conversations take precedence over notes (they have more data)
    // First, highlight all conversations
    conversations.forEach(conv => {
      console.log('💬 Highlighting conversation:', {
        id: conv.id,
        text: conv.selectedText?.substring(0, 30),
        messageCount: conv.messages?.length
      });
      highlightSavedText(conv.selectedText, 'conversation', conv);
    });

    // Then highlight notes (but only if not already highlighted by a conversation)
    notes.forEach(note => {
      // Check if this text is already highlighted
      const alreadyHighlighted = persistentHighlights.some(h =>
        h.textContent.includes(note.selectedText.substring(0, 30))
      );

      if (!alreadyHighlighted) {
        console.log('📝 Highlighting note:', {
          id: note.id,
          text: note.selectedText?.substring(0, 30)
        });
        highlightSavedText(note.selectedText, 'note', note);
      } else {
        console.log('⏭️ Skipping note (already highlighted as conversation):', note.selectedText?.substring(0, 30));
      }
    });

    console.log('✅ Highlights loaded:', persistentHighlights.length, 'total');
  } catch (error) {
    console.error('Error loading saved highlights:', error);
  }
}

// Highlight saved text on page
function highlightSavedText(textToFind, type, data) {
  try {
    // Simple text search and highlight
    const bodyText = document.body.innerText || document.body.textContent;
    if (!bodyText.includes(textToFind)) return;

    // Use TreeWalker to find text nodes
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null
    );

    let node;
    while (node = walker.nextNode()) {
      const text = node.textContent;
      const index = text.indexOf(textToFind);

      if (index !== -1 && node.parentElement) {
        // Don't highlight if already inside a highlight or script/style
        const parent = node.parentElement;
        if (parent.classList.contains('claude-highlight') ||
            ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) {
          continue;
        }

        // Create highlight span
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + textToFind.length);

        const highlight = document.createElement('span');
        highlight.className = `claude-highlight claude-highlight-${type}`;
        highlight.setAttribute('data-type', type);
        highlight.setAttribute('data-id', data.id);
        highlight.title = `Click to view ${type}`;

        // Add click handler - open chat directly
        highlight.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();

          console.log('🖱️ Highlight clicked:', { type, dataId: data.id });

          // Re-fetch full data from storage to ensure we have all messages
          console.log('📥 Refetching from storage...');
          const fullData = await refetchItemFromStorage(data.id, type);
          console.log('📥 Refetch result:', {
            found: !!fullData,
            hasMessages: fullData?.messages?.length,
            type
          });

          if (fullData) {
            console.log('✅ Using refetched data');
            openChatFromHighlight(highlight, fullData, type);
          } else {
            console.log('⚠️ Refetch failed, using original data');
            // Fallback to original data if refetch fails
            openChatFromHighlight(highlight, data, type);
          }
        });

        range.surroundContents(highlight);
        persistentHighlights.push(highlight);

        // Only highlight first occurrence
        break;
      }
    }
  } catch (error) {
    console.error('Error highlighting text:', error);
  }
}

// Create live highlight immediately after interaction (without page refresh)
function createLiveHighlight(textToFind, type, data) {
  // Check if this text is already highlighted
  const existing = persistentHighlights.find(h =>
    h.textContent === textToFind && h.getAttribute('data-type') === type
  );
  if (existing) return;

  // Use the same highlighting logic
  highlightSavedText(textToFind, type, data);
}

// Open chat directly from clicking a highlight
function openChatFromHighlight(highlightElement, data, type) {
  try {
    console.log('openChatFromHighlight called', { type, hasMessages: !!data.messages, messageCount: data.messages?.length });

    // Close any existing chat popup
    if (chatPopup) {
      closeChatPopup();
    }

    // Get position from highlight element
    const rect = highlightElement.getBoundingClientRect();

    // Set up the selection data
    currentSelection = {
      text: data.selectedText,
      range: null
    };

    // Create popup container
    const container = document.createElement('div');
    container.id = 'claude-chat-popup-container';
    container.style.cssText = 'all: initial; position: absolute; z-index: 2147483647;';

    // Calculate position
    const position = calculatePopupPosition(rect);
    container.style.left = `${position.x}px`;
    container.style.top = `${position.y}px`;

    // Create shadow root
    const shadow = container.attachShadow({ mode: 'open' });

    // Create popup HTML
    shadow.innerHTML = createChatPopupHTML(data.selectedText);

    document.body.appendChild(container);

    console.log('Chat popup container added to body');
    console.log('About to initialize chat with:', {
      type,
      hasDataMessages: !!data.messages,
      dataMessagesLength: data.messages?.length,
      dataKeys: Object.keys(data)
    });

    // Initialize chat with existing conversation if it has messages
    if (type === 'conversation' && data.messages && data.messages.length > 0) {
      console.log('✅ Initializing with existing conversation', data.messages.length, 'messages');
      console.log('Messages being passed:', data.messages);
      initializeChatPopup(shadow, data.selectedText, data.context || { before: '', after: '' }, data.id, data.messages);
    } else {
      console.log('❌ Initializing fresh conversation (no messages found)', {
        isConversation: type === 'conversation',
        hasMessages: !!data.messages,
        messageLength: data.messages?.length
      });
      // For notes or conversations without messages, start fresh
      initializeChatPopup(shadow, data.selectedText, data.context || { before: '', after: '' });
    }

    chatPopup = { container, shadow };

    console.log('Chat popup initialized');

    // Focus input after a brief delay
    setTimeout(() => {
      const input = shadow.getElementById('chatInput');
      if (input) {
        input.focus();
        console.log('Input focused');
      }
    }, 100);
  } catch (error) {
    console.error('Error in openChatFromHighlight:', error);
  }
}

// Create note popup HTML
function createNotePopupHTML(note) {
  return `
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      .saved-popup {
        width: 400px;
        max-height: 500px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        border: 1px solid #e1e4e8;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        overflow: hidden;
      }
      .popup-header {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        padding: 12px 14px;
        color: white;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .popup-title { font-size: 14px; font-weight: 600; }
      .close-btn {
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        width: 28px;
        height: 28px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 18px;
      }
      .popup-body {
        padding: 16px;
        max-height: 400px;
        overflow-y: auto;
      }
      .note-text {
        font-size: 14px;
        line-height: 1.6;
        color: #2d3748;
        margin-bottom: 12px;
      }
      .note-meta {
        font-size: 12px;
        color: #6c757d;
        padding-top: 12px;
        border-top: 1px solid #e1e4e8;
        margin-bottom: 12px;
      }
      .continue-btn {
        width: 100%;
        padding: 10px;
        background: #10b981;
        color: white;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s;
      }
      .continue-btn:hover {
        background: #059669;
      }
    </style>
    <div class="saved-popup">
      <div class="popup-header">
        <div class="popup-title">📝 Saved Note</div>
        <button class="close-btn">×</button>
      </div>
      <div class="popup-body">
        <div class="note-text">${escapeHtml(note.selectedText)}</div>
        <div class="note-meta">
          Saved ${new Date(note.timestamp).toLocaleDateString()}
        </div>
        <button class="continue-btn">💬 Chat about this</button>
      </div>
    </div>
  `;
}

// Create conversation popup HTML
function createConversationPopupHTML(conv) {
  const messagesHTML = conv.messages.slice(0, 3).map(msg => `
    <div style="margin-bottom: 10px; padding: 8px 10px; border-radius: 6px; background: ${msg.role === 'user' ? '#667eea' : '#f8f9fa'}; color: ${msg.role === 'user' ? 'white' : '#2d3748'}; font-size: 13px;">
      <div style="font-weight: 600; font-size: 11px; margin-bottom: 4px; opacity: 0.8;">${msg.role === 'user' ? 'You' : 'Claude'}</div>
      ${escapeHtml(msg.content.substring(0, 150))}${msg.content.length > 150 ? '...' : ''}
    </div>
  `).join('');

  return `
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      .saved-popup {
        width: 400px;
        max-height: 500px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        border: 1px solid #e1e4e8;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        overflow: hidden;
      }
      .popup-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        padding: 12px 14px;
        color: white;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .popup-title { font-size: 14px; font-weight: 600; }
      .close-btn {
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        width: 28px;
        height: 28px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 18px;
      }
      .popup-body {
        padding: 16px;
        max-height: 400px;
        overflow-y: auto;
      }
      .note-meta {
        font-size: 12px;
        color: #6c757d;
        padding-top: 12px;
        border-top: 1px solid #e1e4e8;
        margin-bottom: 12px;
      }
      .continue-btn {
        width: 100%;
        padding: 10px;
        background: #667eea;
        color: white;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s;
      }
      .continue-btn:hover {
        background: #5568d3;
      }
    </style>
    <div class="saved-popup">
      <div class="popup-header">
        <div class="popup-title">💬 Saved Conversation (${conv.messages.length} messages)</div>
        <button class="close-btn">×</button>
      </div>
      <div class="popup-body">
        ${messagesHTML}
        ${conv.messages.length > 3 ? '<div style="font-size: 12px; color: #6c757d; margin-top: 8px;">+ ' + (conv.messages.length - 3) + ' more messages</div>' : ''}
        <div class="note-meta">
          Last updated ${new Date(conv.lastUpdated || conv.timestamp).toLocaleDateString()}
        </div>
        <button class="continue-btn">Continue Conversation</button>
      </div>
    </div>
  `;
}

// Open chat from saved note or conversation
function openChatFromSaved(data, type) {
  try {
    console.log('openChatFromSaved called', { data, type });

    // Close any existing chat popup
    if (chatPopup) {
      closeChatPopup();
    }

    // Set up the selection data
    currentSelection = {
      text: data.selectedText,
      range: null
    };

    // Calculate position near the highlight if possible
    const highlight = document.querySelector(`[data-id="${data.id}"]`);
    let rect;
    if (highlight) {
      rect = highlight.getBoundingClientRect();
    } else {
      // Default position in center-right of screen
      rect = {
        left: window.innerWidth / 2 - 190,
        bottom: 150,
        top: 150,
        right: window.innerWidth / 2 + 190
      };
    }

    // Create popup container
    const container = document.createElement('div');
    container.id = 'claude-chat-popup-container';
    container.style.cssText = 'all: initial; position: absolute; z-index: 2147483647;';

    // Calculate position
    const position = calculatePopupPosition(rect);
    container.style.left = `${position.x}px`;
    container.style.top = `${position.y}px`;

    // Create shadow root
    const shadow = container.attachShadow({ mode: 'open' });

    // Create popup HTML
    shadow.innerHTML = createChatPopupHTML(data.selectedText);

    document.body.appendChild(container);

    console.log('Chat popup container added to body');

    // Initialize chat with existing conversation if it's a conversation type
    if (type === 'conversation' && data.messages && data.messages.length > 0) {
      console.log('Initializing with existing conversation', data.messages.length, 'messages');
      initializeChatPopup(shadow, data.selectedText, data.context || { before: '', after: '' }, data.id, data.messages);
    } else {
      console.log('Initializing fresh conversation for note');
      // For notes, start fresh conversation
      initializeChatPopup(shadow, data.selectedText, data.context || { before: '', after: '' });
    }

    chatPopup = { container, shadow };

    console.log('Chat popup initialized');

    // Focus input after a brief delay
    setTimeout(() => {
      const input = shadow.getElementById('chatInput');
      if (input) {
        input.focus();
        console.log('Input focused');
      } else {
        console.error('Input not found');
      }
    }, 100);
  } catch (error) {
    console.error('Error in openChatFromSaved:', error);
  }
}

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
