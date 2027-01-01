// Sends one chat turn to the tutor API. Only the conversation ID and the
// current prompt are sent; the server adds the history from its Map.
export async function sendChat(conversationId, prompt, { baseUrl = "/api", fetchImpl = fetch } = {}) {
  let res;
  try {
    res = await fetchImpl(`${baseUrl}/tutor/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, prompt }),
    });
  } catch {
    throw new Error("Could not reach the server. Is it running?");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON body, handled below
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  if (typeof data?.response !== "string" || !data.response.trim()) {
    throw new Error("The server returned no answer.");
  }
  if (data.conversationId !== conversationId) {
    throw new Error("The reply belongs to a different conversation.");
  }
  return data;
}
