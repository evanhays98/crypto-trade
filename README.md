# 🚀 Snipift

*Snippet + Shift — AI-Assisted Coding Workspace*

**Snipift** is an intelligent coding environment that integrates with your local project folder and enhances development
through AI-powered assistance.  
The name comes from combining **“snippet”** (code fragment) and **“shift”** (change/move forward).

---

## ✨ Key Features

### 📂 Folder Integration

- Select a **local project folder** using the File System Access API.
- Preview files and reload contents anytime.
- Optionally exclude hidden items from the AI context.

### 💬 Chat-Driven Edits

- Request **code changes through natural conversation**.
- AI proposes file writes, string replacements, or deletions.
- Safe and controlled: changes apply only if you grant write permissions.

### 🛡️ Safety & Precision

- **Safe file selection** step (optional) lets the AI suggest only relevant files to inspect.
- Hide specific files/folders from prompts to protect sensitive content.

### 🌐 Web Preview

- Open an **embedded WebFrame (iframe)** to view or run your app after edits.
- Auto-open behavior is configurable.

### 🎙️ Voice Input

- Built-in **speech-to-text** for dictating prompts.
- Supports **interim and final transcripts**.

### 🕑 History & Snapshots

- Every edit produces a **snapshot of your project state**.
- Easily roll back or reload any past state via History.

### 📜 Logs

- Session logs stored in **markdown format**.
- Includes collapsible code blocks for clarity.

### ⚙️ Settings

- Configure:
    - **LLM model**
    - **API key**
    - **Speech language**
    - **Web frame URL**
    - **Behavior toggles**
- All settings and logs are persisted in **IndexedDB**.

---

## ✅ Benefits

- Safe, reversible edits
- Transparent history and logs
- Seamless folder and preview integration
- Flexible input: text, chat, or voice

---
