// DOM elements
const notesTab = document.querySelector('[data-tab="notes"]');
const conversationsTab = document.querySelector('[data-tab="conversations"]');
const notesTabContent = document.getElementById('notesTab');
const conversationsTabContent = document.getElementById('conversationsTab');
const notesList = document.getElementById('notesList');
const conversationsList = document.getElementById('conversationsList');
const notesCount = document.getElementById('notesCount');
const conversationsCount = document.getElementById('conversationsCount');
const optionsLink = document.getElementById('optionsLink');
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const modalClose = document.getElementById('modalClose');

// Load data on popup open
async function loadData() {
  await Promise.all([
    loadNotes(),
    loadConversations()
  ]);
}

// Load notes
async function loadNotes() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getNotes' });

    if (response.success) {
      const notes = response.notes || [];
      notesCount.textContent = notes.length;
      renderNotes(notes);
    } else {
      notesList.innerHTML = '<div class="empty">Failed to load notes</div>';
    }
  } catch (error) {
    console.error('Error loading notes:', error);
    notesList.innerHTML = '<div class="empty">Error loading notes</div>';
  }
}

// Load conversations
async function loadConversations() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getConversations' });

    if (response.success) {
      const conversations = response.conversations || [];
      conversationsCount.textContent = conversations.length;
      renderConversations(conversations);
    } else {
      conversationsList.innerHTML = '<div class="empty">Failed to load conversations</div>';
    }
  } catch (error) {
    console.error('Error loading conversations:', error);
    conversationsList.innerHTML = '<div class="empty">Error loading conversations</div>';
  }
}

// Render notes
function renderNotes(notes) {
  if (notes.length === 0) {
    notesList.innerHTML = `
      <div class="empty">
        <div class="empty-icon">📝</div>
        <div class="empty-text">No saved notes yet.<br>Highlight text on any page to get started!</div>
      </div>
    `;
    return;
  }

  // Sort by timestamp (newest first)
  const sortedNotes = notes.sort((a, b) => b.timestamp - a.timestamp);

  const html = sortedNotes.map(note => `
    <div class="item note-item" data-id="${note.id}">
      <div class="item-text">${escapeHtml(note.selectedText)}</div>
      <div class="item-meta">
        <div class="item-page" title="${escapeHtml(note.pageTitle)}">${escapeHtml(note.pageTitle)}</div>
        <div class="item-date">${formatDate(note.timestamp)}</div>
      </div>
      <div class="item-actions">
        <button class="btn-small view-btn" data-id="${note.id}">View</button>
        <button class="btn-small delete-btn" data-id="${note.id}">Delete</button>
      </div>
    </div>
  `).join('');

  notesList.innerHTML = html;

  // Attach event listeners
  notesList.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const noteId = btn.getAttribute('data-id');
      const note = notes.find(n => n.id === noteId);
      if (note) viewNote(note);
    });
  });

  notesList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const noteId = btn.getAttribute('data-id');
      if (confirm('Delete this note?')) {
        await deleteNote(noteId);
      }
    });
  });
}

// Render conversations
function renderConversations(conversations) {
  if (conversations.length === 0) {
    conversationsList.innerHTML = `
      <div class="empty">
        <div class="empty-icon">💬</div>
        <div class="empty-text">No conversations yet.<br>Select text and chat with Claude!</div>
      </div>
    `;
    return;
  }

  // Sort by last updated (newest first)
  const sortedConversations = conversations.sort((a, b) =>
    (b.lastUpdated || b.timestamp) - (a.lastUpdated || a.timestamp)
  );

  const html = sortedConversations.map(conv => {
    const firstUserMessage = conv.messages.find(m => m.role === 'user');
    const preview = firstUserMessage ? firstUserMessage.content : conv.selectedText;
    const messageCount = conv.messages.length;

    return `
      <div class="item conversation-item" data-id="${conv.id}">
        <div class="item-text">${escapeHtml(preview)}</div>
        <div class="item-meta">
          <div class="item-page" title="${escapeHtml(conv.pageTitle)}">
            ${escapeHtml(conv.pageTitle)}
            <span class="conversation-badge">💬 ${messageCount} messages</span>
          </div>
          <div class="item-date">${formatDate(conv.lastUpdated || conv.timestamp)}</div>
        </div>
        <div class="item-actions">
          <button class="btn-small view-btn" data-id="${conv.id}">View</button>
          <button class="btn-small delete-btn" data-id="${conv.id}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  conversationsList.innerHTML = html;

  // Attach event listeners
  conversationsList.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const convId = btn.getAttribute('data-id');
      const conv = conversations.find(c => c.id === convId);
      if (conv) viewConversation(conv);
    });
  });

  conversationsList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const convId = btn.getAttribute('data-id');
      if (confirm('Delete this conversation?')) {
        await deleteConversation(convId);
      }
    });
  });
}

// View note in modal
function viewNote(note) {
  modalTitle.textContent = 'Note Details';

  modalBody.innerHTML = `
    <div class="modal-section">
      <div class="modal-label">Selected Text</div>
      <div class="modal-text">${escapeHtml(note.selectedText)}</div>
    </div>
    ${note.context?.before ? `
      <div class="modal-section">
        <div class="modal-label">Context Before</div>
        <div class="modal-text">${escapeHtml(note.context.before)}</div>
      </div>
    ` : ''}
    ${note.context?.after ? `
      <div class="modal-section">
        <div class="modal-label">Context After</div>
        <div class="modal-text">${escapeHtml(note.context.after)}</div>
      </div>
    ` : ''}
    <div class="modal-section">
      <div class="modal-label">Page</div>
      <div class="modal-text">${escapeHtml(note.pageTitle)}</div>
    </div>
    <div class="modal-section">
      <div class="modal-label">URL</div>
      <a href="${note.url}" target="_blank" class="modal-link">${note.url}</a>
    </div>
    <div class="modal-section">
      <div class="modal-label">Saved</div>
      <div class="modal-text">${formatFullDate(note.timestamp)}</div>
    </div>
  `;

  modal.style.display = 'flex';
}

// View conversation in modal
function viewConversation(conv) {
  modalTitle.textContent = 'Conversation';

  const messagesHTML = conv.messages.map(msg => `
    <div class="conversation-message ${msg.role}">
      <div class="message-role">${msg.role === 'user' ? 'You' : 'Claude'}</div>
      <div class="message-content">${escapeHtml(msg.content)}</div>
    </div>
  `).join('');

  modalBody.innerHTML = `
    <div class="modal-section">
      <div class="modal-label">Selected Text</div>
      <div class="modal-text">${escapeHtml(conv.selectedText)}</div>
    </div>
    <div class="modal-section">
      <div class="modal-label">Conversation</div>
      ${messagesHTML}
    </div>
    <div class="modal-section">
      <div class="modal-label">Page</div>
      <div class="modal-text">${escapeHtml(conv.pageTitle)}</div>
    </div>
    <div class="modal-section">
      <div class="modal-label">URL</div>
      <a href="${conv.url}" target="_blank" class="modal-link">${conv.url}</a>
    </div>
    <div class="modal-section">
      <div class="modal-label">Started</div>
      <div class="modal-text">${formatFullDate(conv.timestamp)}</div>
    </div>
  `;

  modal.style.display = 'flex';
}

// Delete note
async function deleteNote(noteId) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'deleteNote',
      noteId
    });

    if (response.success) {
      await loadNotes();
    } else {
      alert('Failed to delete note');
    }
  } catch (error) {
    console.error('Error deleting note:', error);
    alert('Error deleting note');
  }
}

// Delete conversation
async function deleteConversation(conversationId) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'deleteConversation',
      conversationId
    });

    if (response.success) {
      await loadConversations();
    } else {
      alert('Failed to delete conversation');
    }
  } catch (error) {
    console.error('Error deleting conversation:', error);
    alert('Error deleting conversation');
  }
}

// Format date (relative)
function formatDate(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 7) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } else if (days > 0) {
    return `${days}d ago`;
  } else if (hours > 0) {
    return `${hours}h ago`;
  } else if (minutes > 0) {
    return `${minutes}m ago`;
  } else {
    return 'Just now';
  }
}

// Format full date
function formatFullDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Tab switching
notesTab.addEventListener('click', () => {
  notesTab.classList.add('active');
  conversationsTab.classList.remove('active');
  notesTabContent.classList.add('active');
  conversationsTabContent.classList.remove('active');
});

conversationsTab.addEventListener('click', () => {
  conversationsTab.classList.add('active');
  notesTab.classList.remove('active');
  conversationsTabContent.classList.add('active');
  notesTabContent.classList.remove('active');
});

// Settings link
optionsLink.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// Modal close
modalClose.addEventListener('click', () => {
  modal.style.display = 'none';
});

modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    modal.style.display = 'none';
  }
});

// Initialize
loadData();
