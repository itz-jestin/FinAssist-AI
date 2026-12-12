# FinAssist AI

An AI banking assistant. A **router agent** reads each question and sends it to the right specialist agent (for example, the account agent for balance questions). The answer streams back to a React chat UI. The project also has a small support-ticket system.

- **Backend:** FastAPI (`app.py`), runs on `http://127.0.0.1:8000`
- **Frontend:** React + Vite (`finassist-ui/`), runs on `http://localhost:5173`

---

## Project structure

```
FinAssistAI/
├── app.py               # FastAPI backend (entry point)
├── logging_config.py    # Logging setup (console + log file)
├── standalone.py        # Run the assistant without the web UI
├── agents/              # Specialist agents (account agent, etc.)
├── services/            # Router agent and model providers
├── security/            # Session / verification helpers
├── data/                # tickets.json, chat_history.json
├── chroma_db/           # Local vector store
├── files/               # Source documents
├── tests/               # Tests
├── finassist-ui/        # React + Vite frontend
├── About_project/       # Project notes
├── requirements.txt
└── Readme.md
```

---

## Requirements

- **Python 3.11 or 3.12** (TensorFlow does not support newer versions yet)
- **Node.js 18+** and npm
- API keys for the AI model providers used in `services/`

---

## 1. Backend setup

All commands below are for **Git Bash** on Windows, run from the project folder.

**Create and activate a virtual environment**

```bash
python -m venv venv
source venv/Scripts/activate
```

> Command Prompt: `venv\Scripts\activate`
> macOS / Linux: `source venv/bin/activate`

When it works, the terminal line starts with `(venv)`.

**Install the packages**

```bash
pip install -r requirements.txt
```

**Create a `.env` file** in the project folder with your keys:

```
# Add the API keys your model providers need, for example:
OPENAI_API_KEY=your-key-here

# Optional: DEBUG, INFO (default), WARNING, ERROR
LOG_LEVEL=INFO
```

**Check the data files**

`data/tickets.json` and `data/chat_history.json` must exist. If `chat_history.json` is new, it must contain at least:

```json
{}
```

**Run the backend**

```bash
uvicorn app:app --reload
```

Open **http://127.0.0.1:8000/docs** to see and test every endpoint.

---

## 2. Frontend setup

Open a **second terminal** and keep the backend running in the first one.

```bash
cd finassist-ui
npm install
npm run dev
```

Open **http://localhost:5173**.

---

## API endpoints

| Method | Endpoint             | What it does                                            |
|--------|----------------------|---------------------------------------------------------|
| POST   | `/verify`            | Starts a session and returns a `session_id`             |
| POST   | `/ask`               | Sends a question; the answer streams back (NDJSON)      |
| GET    | `/tickets`           | Lists all support tickets                               |
| PATCH  | `/tickets/{id}`      | Updates a ticket's status and resolution notes          |
| POST   | `/logout`            | Ends the session and deletes its chat history           |
| POST   | `/hello`             | Health check                                            |

**How a chat works**

1. The UI calls `/verify` and gets a `session_id`.
2. Each question goes to `/ask` with that `session_id`.
3. The router agent picks a specialist agent, which answers.
4. The last 6 messages of the session are kept in `data/chat_history.json`, so the assistant remembers the conversation.
5. `/logout` removes the session and its history.

---

## Logging

Logs are shown in the terminal and saved to `logs/finassist.log`. When the file reaches 5 MB, a new one starts, and the last 3 old files are kept.

Example:

```
2026-12-12 10:30:12 | INFO    | finassist.api | Question | user=user_a | session=3f9a1c2e | 'what is my balance'
2026-12-12 10:30:14 | INFO    | finassist.api | Answer done | session=3f9a1c2e | 2.31s
```

Set `LOG_LEVEL=DEBUG` in `.env` to see more detail.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Could not import module "main"` | The entry file is `app.py`. Run `uvicorn app:app --reload`. |
| `npm error EPERM ... mkdir 'E:\'` | Windows is blocking npm on that drive. Run cmd as Administrator, or copy `finassist-ui/` to the C: drive and run `npm install` there. |
| `'vite' is not recognized` | `npm install` did not finish. Fix the install error first, and make sure you are inside `finassist-ui/`. |
| `dlib` / `face-recognition` won't install | They need CMake and Visual Studio C++ Build Tools on Windows. |
| `import cv2` fails | Keep only one OpenCV package (`opencv-python`) in `requirements.txt`. |
| `pywin32` won't install on macOS/Linux | It is Windows-only. Remove that line (and `pywinpty`, `win32_setctime`, `pyreadline3`). |
| `401 Invalid or expired session` | The backend restarted and forgot the sessions. Refresh the UI to log in again. |

---

## Updating `requirements.txt`

Activate the venv first, then run:

```bash
pip freeze > requirements.txt
```

Check that the file only lists packages this project uses. If it is full of unrelated packages, the venv was not active when you installed them.

---

## Files not committed

These are listed in `.gitignore`:

```
venv/
__pycache__/
*.pyc
.env
logs/
chroma_db/
node_modules/
```
