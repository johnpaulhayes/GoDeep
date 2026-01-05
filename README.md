# GoDeep

**Go deeper into any text with AI-powered conversations**

A Chrome extension that lets you highlight text on any webpage and instantly chat with Claude AI about it. Your conversations are saved with persistent highlights, so you can continue them anytime.

## Features

✨ **Instant Chat** - Highlight text → Chat popup appears immediately, ready to type

🧠 **Context-Aware** - Claude receives surrounding paragraphs for deeper understanding

💬 **Persistent Conversations** - Purple highlights show saved conversations, click to continue

📝 **Save Notes** - Green highlights for text you want to save (without chatting)

🎨 **Beautiful Markdown** - Claude's responses render with proper formatting (bold, code, lists, links)

📌 **Flexible Positioning** - Toggle between contextual (near selection) and docked (right side)

🔒 **Privacy First** - All data stays in your browser, uses your own Anthropic API key

⚡ **Auto-Save** - Conversations save automatically on first message

## Installation

### Step 1: Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right corner)
3. Click **Load unpacked**
4. Select the `claude-text-highlighter` directory
5. The extension icon should appear in your Chrome toolbar

### Step 2: Get Your Anthropic API Key

1. Visit [console.anthropic.com](https://console.anthropic.com)
2. Sign in or create an account
3. Navigate to API Keys section
4. Create a new API key (starts with `sk-ant-`)
5. Copy your API key

### Step 3: Configure the Extension

1. Click the extension icon in your Chrome toolbar
2. Click the ⚙️ (Settings) icon
3. Paste your Anthropic API key
4. Click **Test Connection** to verify it works
5. Click **Save Settings**

## How to Use

### Basic Flow

**1. Highlight text** on any webpage (minimum 10 characters)
- A chat popup appears instantly near your selection
- Input field is focused and ready to type

**2. Ask Claude a question**
- Type your question about the highlighted text
- Press **Enter** or click **Send**
- Claude responds with context-aware insights

**3. Continue the conversation**
- Keep asking follow-up questions
- Claude maintains full conversation history
- **Purple highlight appears automatically** on the page

**4. Return anytime**
- Refresh the page → Purple highlights appear
- Click any purple highlight → Full conversation loads
- Continue exactly where you left off

### Popup Controls

**Header Buttons:**
- **📌 Pin** - Toggle between contextual position and right-side docked
- **💾 Save** - Save as a note (green highlight) without chatting
- **× Close** - Close the popup (ESC also works)

**Chat Input:**
- **Enter** - Send message
- **Shift+Enter** - New line in message
- **ESC** - Close popup

### Understanding Highlights

When you revisit a page:

**🟣 Purple Highlights** = Saved Conversations
- You've chatted with Claude about this text
- Click to continue the conversation with full history

**🟢 Green Highlights** = Saved Notes
- You saved this text (using 💾 button)
- Click to start a fresh conversation about it

**Visual Feedback:**
- Highlights appear automatically when page loads
- Hover over highlights to see them intensify
- Click any highlight to open chat popup instantly

### Viewing All Your Data

**Click the extension icon** to open the popup:

**Notes Tab (📝):**
- All manually saved notes
- Sorted by most recent
- Click **View** for full details
- Click **Delete** to remove

**Conversations Tab (💬):**
- All your AI conversations
- Shows message count and last updated
- Click **View** to see full conversation
- Click **Delete** to remove

## Features in Detail

### Context Extraction

When you highlight text, GoDeep automatically:
- Captures your selected text
- Extracts ~500 characters before the selection
- Extracts ~500 characters after the selection
- Sends this context to Claude for better understanding

### Intelligent Chat Popup

The chat popup is:
- **Contextual** - Appears near your selection by default
- **Flexible** - Toggle to right-side docking with 📌 button
- **Isolated** - Uses Shadow DOM to prevent style conflicts
- **Smart** - Auto-saves on first message
- **Persistent** - Creates clickable highlights automatically

### Markdown Rendering

Claude's responses render beautifully with support for:
- **Bold text** and *italic text*
- `Inline code` and code blocks
- [Clickable links](url)
- Bullet lists and numbered lists
- Headers (H1, H2, H3)
- Line breaks and paragraphs

### Auto-Save Behavior

**When you chat:**
- First message automatically saves as a conversation
- Purple highlight appears immediately (no refresh needed)
- All subsequent messages update the same conversation
- No manual save needed

**When you use 💾 Save button:**
- Saves as a note (without chatting)
- Green highlight appears immediately
- Can chat about it later by clicking the highlight

### Data Storage

All your data is stored locally in Chrome:
- **Conversations** - Stored in Chrome's local storage (10MB limit)
- **Notes** - Stored in Chrome's local storage
- **API Key** - Stored in Chrome's sync storage (encrypted, syncs across devices)
- **No cloud storage** - Everything stays on your device

## Privacy & Security

- ✅ Your API key is stored securely in Chrome's encrypted sync storage
- ✅ All notes and conversations stay on your device
- ✅ No data is sent to any server except Anthropic's API (for Claude responses)
- ✅ The extension only accesses pages when you actively use it
- ✅ Open source - review the code yourself

## Keyboard Shortcuts

- **ESC** - Close chat popup
- **Enter** - Send message in chat
- **Shift+Enter** - New line in chat input

## Troubleshooting

### "Please configure your API key" error

**Solution:** Click the extension icon → Settings (⚙️) → Enter your Anthropic API key → Test Connection → Save Settings

### Chat popup doesn't appear when selecting text

**Possible causes:**
- Selected text is too short (must be 10+ characters)
- Try selecting again
- Refresh the page and try again

### Chat not responding or showing errors

**Possible causes:**
- Invalid API key - Test your key in Settings
- Network connection issues
- Rate limit reached on your API key (wait a few minutes)
- Check browser console for errors (F12 → Console)

### Highlights not appearing on page reload

**Solutions:**
- Make sure you chatted or saved on this exact URL
- Some dynamic sites change URLs - highlights match exact URLs only
- Check the popup to see if conversations are saved

### Extension not loading in Chrome

**Solutions:**
- Enable Developer mode in `chrome://extensions/`
- Make sure you selected the `claude-text-highlighter` directory (not subdirectories)
- Check for error messages on the extensions page
- Try removing and re-adding the extension

### "API Error" messages

**Common errors:**
- **Invalid API key** - Check your key format (should start with `sk-ant-`)
- **Rate limit** - Wait a few minutes and try again
- **Network error** - Check your internet connection
- **Authentication error** - Regenerate your API key at console.anthropic.com
- **Extra inputs error** - Reload the extension (this is fixed in current version)

## Technical Details

### Built With

- **Manifest V3** - Modern Chrome extension architecture
- **Shadow DOM** - Complete style isolation for chat popup
- **Anthropic Messages API** - Claude Sonnet 4.5 model
- **Chrome Storage API** - Local and sync storage

### Permissions

The extension requires these permissions:
- **activeTab** - Access current page content (only when you use the extension)
- **storage** - Save notes, conversations, and settings
- **scripting** - Inject content script for text selection
- **host_permissions** - Call Anthropic API (api.anthropic.com)

### API Usage

- **Model:** `claude-sonnet-4-5-20250929` (Claude Sonnet 4.5)
- **Max tokens:** 1024 per response
- **System prompt:** Includes selected text and surrounding context
- **Conversation history:** Maintained for multi-turn conversations
- **Context window:** 500 characters before + 500 characters after selection

## Development

### File Structure

```
claude-text-highlighter/
├── manifest.json          # Extension configuration
├── background.js          # Service worker (API calls, storage)
├── content.js             # Page interaction (selection, chat, highlights)
├── content.css            # Highlight styling
├── popup.html/js/css      # Extension popup (notes/conversations viewer)
├── options.html/js/css    # Settings page (API key config)
├── icons/                 # Extension icons (16, 48, 128)
└── README.md              # This file
```

### Key Functions

**background.js:**
- `callClaudeAPI()` - Makes API calls to Anthropic with proper headers
- `saveNote()` - Saves note to Chrome local storage
- `saveConversation()` - Saves conversation with messages to storage
- `testApiKey()` - Validates API key via test request

**content.js:**
- `handleTextSelection()` - Detects text selection and shows popup
- `extractContext()` - Gets surrounding paragraphs (500 chars each)
- `showChatPopup()` - Creates chat interface with Shadow DOM
- `loadSavedHighlights()` - Highlights saved items when page loads
- `markdownToHtml()` - Renders Claude's markdown responses

### Architecture Highlights

- **Shadow DOM** - Complete style isolation prevents conflicts with page CSS
- **Message Passing** - Async communication between content script and background worker
- **Smart Deduplication** - Conversations take precedence over notes for same text
- **Live Highlights** - Appear immediately without page refresh
- **Position Toggle** - Switch between contextual and fixed positioning

## Future Enhancements

Planned features for future versions:
- Export notes and conversations as JSON/Markdown
- Search functionality across all saved items
- Tags for organizing notes
- Collections for grouping related content
- Dark mode theme
- Custom keyboard shortcuts
- PDF support (highlight and chat about PDFs)
- Context menu integration (right-click to chat)
- Browser sync option
- Custom icon design

## Support & Feedback

- **Issues:** Report bugs or request features via GitHub Issues
- **Questions:** Check troubleshooting section above
- **Privacy:** No telemetry or analytics - completely private

## License

MIT License - See LICENSE file for details

## Credits

Built with:
- [Anthropic Claude API](https://www.anthropic.com) - Claude Sonnet 4.5
- Chrome Extensions API - Manifest V3
- Shadow DOM for style isolation
- Love for deep understanding ❤️

---

**Version:** 1.0.0
**Last Updated:** January 2026
**Model:** Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`)

**Go deep into understanding. One highlight at a time.** 🚀
