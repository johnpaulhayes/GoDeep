# Extension Icons

This directory should contain the extension icons in the following sizes:

## Required Icons

- **icon16.png** - 16x16 pixels (toolbar icon)
- **icon48.png** - 48x48 pixels (extension management page)
- **icon128.png** - 128x128 pixels (Chrome Web Store)

## How to Create Icons

### Option 1: Use an Icon Generator

1. Visit [favicon.io](https://favicon.io/favicon-generator/) or similar service
2. Create a simple icon with text like "CT" (Claude Text) or a lightbulb/chat symbol
3. Choose colors that match the extension theme (purple/blue gradient: #667eea to #764ba2)
4. Download the generated icons
5. Resize to 16x16, 48x48, and 128x128 using an image editor

### Option 2: Use Emoji as Icon (Quick & Easy)

1. Visit [favicon.io/emoji-favicons/](https://favicon.io/emoji-favicons/)
2. Choose an emoji like 💬 (speech balloon) or 💡 (lightbulb)
3. Download the generated icons
4. Rename to icon16.png, icon48.png, icon128.png

### Option 3: Design Custom Icon

Use tools like:
- Figma
- Canva
- Adobe Illustrator
- GIMP (free)

**Design Guidelines:**
- Simple, recognizable design
- Works well at small sizes (16x16)
- Matches extension's purple/blue color scheme
- Represents highlighting or chat functionality

## Current Status

⚠️ **Placeholder icons needed** - The extension will work without icons, but Chrome will show a default puzzle piece icon. For the best experience, add proper icons before distributing.

## Testing Without Icons

The extension is fully functional without custom icons. Chrome will use default icons:
- Load the extension as "unpacked" in Developer mode
- You'll see a default puzzle piece icon in the toolbar
- All functionality works normally

## Adding Icons Later

Once you have icons:
1. Place icon16.png, icon48.png, icon128.png in this directory
2. Reload the extension in `chrome://extensions/`
3. The new icons will appear immediately
