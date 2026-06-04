# Blooming

A side-by-side AI chat playground for comparing how different models answer the same prompt. Talk to Claude, GPT, and Gemini in one place, with live token and cost tracking, web search, file and image input, and a side panel for notes, tasks, and pinned messages.

I built Blooming as a tool for studying model behavior. Putting frontier models next to each other on the same question makes their differences in framing, priorities, and tone easy to see.

## Features

- Chat with Claude, GPT, and Gemini, switchable per provider
- Live token usage and cost tracking per conversation
- Web search, file upload, and image paste
- Notes, tasks, and pinned messages in a side panel
- Conversation history saved locally in the browser
- Incognito mode for context-free, unsaved messages

## Bring your own keys

Blooming runs entirely in the browser and ships no API keys. On first load you enter your own Anthropic, OpenAI, or Gemini keys. They are stored only in your browser's local storage and sent directly to each provider.

## Run it locally

```bash
npm install
npm run dev
```

## Tech

React 19 and Vite. Single-file component, no backend.

## License

MIT. See [LICENSE](LICENSE).
