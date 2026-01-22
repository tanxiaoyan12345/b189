---

# 🏈 Draft Box

Draft Box is a real-time fantasy draft presentation app designed for use on both TV (host) and mobile (players). Built with React, Node.js, and Socket.IO for seamless, low-latency interaction.

---

## 🚀 Features

* Host can create a room with a unique 4-letter code
* Players can join via mobile using that code
* Real-time updates of players joining and picks being made
* Basic room memory and synchronization logic
* Expandable architecture for timers, ADP, sound effects, and more

---

## 🛠️ Tech Stack

* **Frontend**: Vite + React + React Router
* **Backend**: Node.js + Express + Socket.IO
* **Styling**: Tailwind CSS
* **Real-Time**: WebSockets (via Socket.IO)

---

## 📦 Getting Started

### 1. Enter repo

```
cd DraftBox
```

### 2. Install Dependencies

**Frontend:**

```
npm install
```

**Backend (in `/server`):**

```
cd server
npm install
```

### 3. Run the App

**Start backend:**

```
node index.js
```

**Start frontend (from root):**

```
npm run dev
```

---

## 🌐 Environment Variables

Create a `.env` file in the root of the project:

```
VITE_SOCKET_SERVER=http://localhost:3001
```

Replace with your production URL when deploying.

---

## 📄 License

MIT License — use it, fork it, build cool stuff with it.

