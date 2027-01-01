import React, { useReducer, useState } from "react";
import { sendChat } from "./api.js";
import { chatReducer, createInitialState, getActiveChat, getChatList } from "./chatState.js";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

export default function App() {
  // Lazy initializer: the first UUID is created once, not on every render.
  const [state, dispatch] = useReducer(chatReducer, null, () =>
    createInitialState(crypto.randomUUID())
  );
  const [prompt, setPrompt] = useState("");
  const [inputError, setInputError] = useState("");

  const activeChat = getActiveChat(state);
  const busy = state.pendingId !== null;

  function handleNewChat() {
    dispatch({ type: "new_chat", id: crypto.randomUUID() });
    setPrompt("");
    setInputError("");
  }

  function handleSelect(id) {
    dispatch({ type: "select_chat", id });
    setInputError("");
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text) {
      setInputError("Type a question first.");
      return;
    }
    if (busy) return;

    // Capture the ID before awaiting so the reply goes to this chat.
    const conversationId = state.activeId;
    setInputError("");
    setPrompt("");
    dispatch({ type: "send_start", id: conversationId, text });

    try {
      const data = await sendChat(conversationId, text, { baseUrl: API_BASE });
      dispatch({ type: "send_success", id: conversationId, text: data.response });
    } catch (err) {
      dispatch({ type: "send_failure", id: conversationId, error: err.message });
      setPrompt(text); // put the question back so it can be retried
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>CodeBuddy</h1>
        <button type="button" onClick={handleNewChat} disabled={busy}>
          + New chat
        </button>
        <ul>
          {getChatList(state).map((chat) => (
            <li key={chat.id}>
              <button
                type="button"
                className={chat.id === state.activeId ? "chat-item active" : "chat-item"}
                aria-current={chat.id === state.activeId ? "true" : undefined}
                onClick={() => handleSelect(chat.id)}
                disabled={busy && chat.id !== state.activeId}
                title={chat.title}
              >
                {chat.title}
              </button>
            </li>
          ))}
        </ul>
        <p className="note">Chats live in this tab only. Refreshing the page clears the list.</p>
      </aside>

      <main className="chat">
        <header>
          <h2>{activeChat.title}</h2>
          <code title="conversationId sent with each request">{activeChat.id}</code>
        </header>

        <div className="messages">
          {activeChat.messages.length === 0 && (
            <p className="empty">Ask a coding question to start this chat.</p>
          )}
          {activeChat.messages.map((message, index) => (
            <div key={index} className={`bubble ${message.role}${message.failed ? " failed" : ""}`}>
              <strong>{message.role === "user" ? "You" : "CodeBuddy"}</strong>
              <p>{message.content}</p>
              {message.failed && <small>Not answered. This message was not saved by the server.</small>}
            </div>
          ))}
          {busy && state.pendingId === activeChat.id && (
            <p className="status" role="status">CodeBuddy is thinking...</p>
          )}
        </div>

        {state.error && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}

        <form onSubmit={handleSend}>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about closures, arrays, React hooks..."
            disabled={busy}
            maxLength={4000}
            rows={3}
          />
          {inputError && <p className="error">{inputError}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "Sending..." : "Send"}
          </button>
        </form>
      </main>
    </div>
  );
}
