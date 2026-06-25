# Hikari — Desktop AI Coding Assistant

**Hikari** is a premium, light-themed desktop AI coding assistant. Built on top of Electron, React, TypeScript, and Monaco Editor, it runs entirely offline using your local **Ollama** LLM server.

---

## Key Features

1. **Local AI Model Integration**: Automatically detects and lets you select any model installed in your local Ollama client (e.g. `llama3.1:8b`, `deepseek-coder`, `codellama`, etc.).
2. **Dynamic Model Management**: Fetch available models and download/pull new ones with a real-time progress bar directly within the app.
3. **Workspace Explorer**: Open any folder, browse directories, create, rename, and delete files.
4. **Premium Code Editor**: Embedded Monaco Editor with support for syntax highlighting, multi-tab file layout, smooth cursor tracking, and Ctrl+S saving hooks.
5. **Context-Aware Chat**: Side-panel chat interface that automatically reads active file paths, document contents, and cursor selections to inject relevant context into LLM queries.
6. **Inline Right-Click Actions**: Highlight any code snippet in the editor and right-click to trigger quick actions:
   * **Explain Code**
   * **Refactor Code**
   * **Fix Code**
   * **Generate Tests**
7. **Offline-First Security**: Runs an internal Express server in the main process to handle IPC routing safely without exposing direct Node.js access to the frontend.

---

## Prerequisites

Hikari requires **Ollama** to be installed and running on your local machine:
1. Download Ollama from the [official website](https://ollama.com).
2. Install and launch Ollama.
3. Pull at least one coding model via terminal (e.g. `ollama run llama3:8b` or `ollama pull deepseek-coder:6.7b`), or download them directly using Hikari's **+ Add Model** dialog.

---

## Installation & Setup

Clone the repository and install the dependencies:

```bash
# Install project dependencies
npm install
```

---

## Development

To run the application in development mode with hot-reloading:

```bash
# Starts Vite dev server and spawns Electron app
npm run dev
```

---

## Building & Packaging

To compile typescript source files and bundle the React assets:

```bash
# Verify TypeScript compile & Vite build
npm run build
```

To package the application into a standalone distribution installer (`.exe` for Windows, `.dmg` for macOS, or `.AppImage` for Linux):

```bash
# Run build and package using electron-builder
npm run package
```

The installer packages will be outputted under the `release/` directory.

---

## Technology Stack

* **Frontend**: React, TypeScript, TailwindCSS, Monaco Editor, Zustand
* **Backend**: Electron, Node.js (Express), Node HTTP/IPC streams
* **Local LLM Engine**: Ollama REST API
