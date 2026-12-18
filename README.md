# Real-Time Chat

A full-stack chat app with real-time messaging, file and voice sharing, and a built-in AI assistant. Built with React, Node.js, MongoDB and Socket.io.

**Live demo:** https://real-time-chat-1-ktb4.onrender.com/

The backend runs on Render's free plan, so the first request after a quiet period can take around 50 seconds while it wakes up.

![Conversation view with text, a shared file and an image](docs/screenshots/conversation.png)

![Login page](docs/screenshots/login.png)

## Features

**Messaging**
- Real-time one-to-one chat. Messages go through Socket.io rooms, so only the members of a conversation receive them.
- Text, images, files (up to 25 MB) and voice notes.
- Reply to, edit and delete messages. Pin one message per conversation.
- Block and unblock users. A blocked user is never told they were blocked.
- Online status, last seen, typing indicators and unread counts.
- Message history in MongoDB. The latest 30 messages load first and older ones load as you scroll up.
- Dark and light theme, responsive layout.

**AI assistant (Gemini)**
- A chat panel for general questions. Earlier messages are sent with each request, so follow-up questions work.
- An Explain option on any text message. It uses the previous 12 messages of the conversation as context and returns a short explanation.

**Accounts**
- Register and log in with a username or email.
- Password reset with a one-time code sent by email.

## How it works

### Overall flow

```mermaid
flowchart LR
    A[Register or log in] --> B[Server returns a JWT]
    B --> C[Browser opens a Socket.io connection with the token]
    C --> D[Search for a user and open a conversation]
    D --> E[Send text, image, file or voice note]
    E --> F[Recipient gets it instantly]
    D --> G[Ask the AI assistant]
```

### What happens when you send a message

```mermaid
sequenceDiagram
    participant S as Sender (React)
    participant API as Server (Express + Socket.io)
    participant DB as MongoDB
    participant R as Recipient (React)

    S->>API: send_message (token verified at connection)
    API->>API: Check membership, length limit and block status
    API->>DB: Save the message, update last message and unread count
    API-->>S: receive_message (conversation room)
    API-->>R: receive_message (conversation room)
    R->>API: markAsSeen
    API-->>S: messagesSeen
```

Files and images take one extra step first. The client uploads the file to `POST /api/upload` (rate limited, 25 MB limit), gets back a URL, and then sends a normal message that carries that URL.

### What happens when you use the AI

**AI chat** (`POST /api/ai/chat`): the client sends the conversation so far, up to 20 messages, and the server forwards it to Gemini with a system prompt and returns the answer. The request needs a valid JWT and goes through its own rate limiter.

**Explain** (`POST /api/ai/explain`) does more work on the server:

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Server
    participant DB as MongoDB
    participant G as Gemini

    C->>API: Explain this message (JWT)
    API->>API: Verify token, apply AI rate limit
    API->>DB: Check the user is in the conversation, load the message
    API->>DB: Load the previous 12 text messages as context
    API->>G: Ask the main model to explain it
    G-->>API: Error 429, 500 or 503
    API->>G: Retry, then switch to the fallback model
    G-->>API: Explanation
    API-->>C: Explanation
```

The Gemini key stays on the server and is never sent to the browser.

### Password reset

1. You enter your email on the forgot-password screen.
2. The server emails a one-time code through the Brevo API. The code is stored hashed with bcrypt.
3. The code expires after 10 minutes and stops working after 5 wrong attempts.
4. The response is the same whether or not the email has an account, so it can't be used to find out who is registered.

## Security and reliability

- JWT authentication on the REST API and on the Socket.io handshake. The server reads the username from the verified token and never trusts a name sent by the client, so users can't impersonate each other.
- Rate limits on login, register, password reset, upload, AI and general API routes.
- Every socket event handler is wrapped in try/catch, and global handlers catch unhandled errors so one bad event can't crash the server.
- A compound index on `{ conversationId, createdAt }` keeps pagination fast.
- A React error boundary shows a fallback screen with a reload button instead of a blank page.

## Tech stack

| Area | Technology |
|------|------------|
| Frontend | React, Vite, Socket.io client |
| Backend | Node.js, Express, Socket.io |
| Database | MongoDB with Mongoose |
| Auth | JWT, bcrypt |
| AI | Google Gemini (`@google/genai`) |
| Email | Brevo API |
| Uploads | multer |
| Containers | Docker and Docker Compose |
| Hosting | Render (client and server as separate services) |

## Project structure

```
real-time-chat/
  client/                 React app
    src/
      components/         Sidebar, Chat, AIChat, AIAssistant, ErrorBoundary
      pages/              LoginPage, ChatPage
      config.js           API URL (reads VITE_API_URL)
      socket.js           Socket connection with token
  server/                 Express and Socket.io backend
    models/               User, Message, Conversation
    routes/               auth, users, conversations, ai
    middleware/auth.js    JWT check
    index.js              Server entry and socket events
  docker-compose.yml      MongoDB, server and client
```

## Run it locally

You need Node.js 18 or higher, a MongoDB database (local or Atlas) and a Gemini API key from [Google AI Studio](https://aistudio.google.com/).

```bash
git clone https://github.com/Nimitraj143/real-time-chat.git
cd real-time-chat
```

**Server**

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=any_long_random_string
GEMINI_API_KEY=your_gemini_api_key
BREVO_API_KEY=your_brevo_api_key
```

```bash
npm run dev
```

**Client** (in a second terminal)

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_URL=http://localhost:5000
```

```bash
npm run dev
```

Open http://localhost:5173.

### Environment variables

| Variable | Where | Purpose |
|----------|-------|---------|
| `MONGO_URI` | server | MongoDB connection string |
| `JWT_SECRET` | server | Secret used to sign tokens |
| `GEMINI_API_KEY` | server | Key for the AI assistant |
| `GEMINI_MODEL` | server, optional | Main Gemini model |
| `GEMINI_FALLBACK_MODEL` | server, optional | Model used when the main one is busy |
| `BREVO_API_KEY` | server | Sends the password reset email |
| `PORT` | server, optional | Defaults to 5000 |
| `VITE_API_URL` | client | Backend URL, baked in at build time |

### Run with Docker

Create `server/.env` as above, then from the project root:

```bash
docker compose up --build
```

The app is at http://localhost:3000 and the API at http://localhost:5000. MongoDB runs in its own container and the compose file points the server at it.

## Deploying on Render

The client and server are two separate services.

1. Server: add `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY` and `BREVO_API_KEY` in the Environment tab.
2. Client: set `VITE_API_URL` to the server's URL and redeploy. Vite reads it at build time, so a restart is not enough.
3. If the site looks stale after a deploy, hard refresh with Ctrl + Shift + R.

The server sets `trust proxy` so rate limiting sees each user's real IP behind Render's proxy.

## Known limits and next steps

- Uploaded files are stored on the server's disk, which Render resets on every deploy. Cloud storage such as Cloudinary or S3 is the fix.
- Tokens are long-lived. Short-lived access tokens with refresh tokens in an httpOnly cookie would be safer.
- Socket.io runs on a single instance. Scaling out needs a Redis adapter.
- AI replies are not streamed and AI chat history is not saved.
- There are no automated tests yet.
