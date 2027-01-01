// Pure chat state logic, kept out of the component so it can be tested with node:test.
//
// state = {
//   chats:     { [id]: { id, title, messages: [{ role, content, failed? }] } },
//   order:     [id, ...]   newest chat first (sidebar order)
//   activeId:  id of the chat on screen
//   pendingId: id of the chat waiting for a reply, or null
//   error:     last request error for the active chat, or ""
// }

export const NEW_CHAT_TITLE = "New chat";
const TITLE_LENGTH = 40;

export function createChat(id) {
  return { id, title: NEW_CHAT_TITLE, messages: [] };
}

export function createInitialState(firstId) {
  return {
    chats: { [firstId]: createChat(firstId) },
    order: [firstId],
    activeId: firstId,
    pendingId: null,
    error: "",
  };
}

export function titleFromPrompt(text) {
  const clean = text.trim().replace(/\s+/g, " ");
  return clean.length > TITLE_LENGTH ? `${clean.slice(0, TITLE_LENGTH - 3)}...` : clean;
}

function updateChat(state, id, update) {
  const chat = state.chats[id];
  if (!chat) return state;
  return { ...state, chats: { ...state.chats, [id]: update(chat) } };
}

export function chatReducer(state, action) {
  switch (action.type) {
    case "new_chat": {
      // Switching is blocked while a reply is pending.
      if (state.pendingId || state.chats[action.id]) return state;
      return {
        ...state,
        chats: { ...state.chats, [action.id]: createChat(action.id) },
        order: [action.id, ...state.order],
        activeId: action.id,
        error: "",
      };
    }

    case "select_chat": {
      if (state.pendingId || !state.chats[action.id]) return state;
      return { ...state, activeId: action.id, error: "" };
    }

    case "send_start": {
      const text = action.text?.trim();
      if (state.pendingId || !text || !state.chats[action.id]) return state;
      const next = updateChat(state, action.id, (chat) => ({
        ...chat,
        title: chat.messages.length === 0 ? titleFromPrompt(text) : chat.title,
        messages: [...chat.messages, { role: "user", content: text }],
      }));
      return { ...next, pendingId: action.id, error: "" };
    }

    // action.id is the ID captured when the request started, not the
    // current activeId, so a reply always lands in the chat that sent it.
    case "send_success": {
      const next = updateChat(state, action.id, (chat) => ({
        ...chat,
        messages: [...chat.messages, { role: "assistant", content: action.text }],
      }));
      return { ...next, pendingId: null };
    }

    // No assistant message is added. The user message is marked as failed
    // because the server did not store it either.
    case "send_failure": {
      const next = updateChat(state, action.id, (chat) => {
        const messages = [...chat.messages];
        const last = messages.at(-1);
        if (last?.role === "user") messages[messages.length - 1] = { ...last, failed: true };
        return { ...chat, messages };
      });
      return { ...next, pendingId: null, error: action.error || "Request failed" };
    }

    default:
      return state;
  }
}

export function getActiveChat(state) {
  return state.chats[state.activeId];
}

export function getChatList(state) {
  return state.order.map((id) => state.chats[id]);
}
