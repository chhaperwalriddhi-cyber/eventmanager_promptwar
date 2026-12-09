'use strict';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

function parseJson(text) {
  const stripped = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('LLM returned invalid JSON');
    return JSON.parse(stripped.slice(start, end + 1));
  }
}

/**
 * Minimal Gemini client. The API key is only sent in a request header and is never logged.
 * generateJson({ system, user }) resolves to a parsed JSON object.
 */
function createGeminiLlm({ apiKey, model = 'gemini-2.5-flash', timeoutMs = 30000, fetchImpl = fetch }) {
  async function once(system, user) {
    const res = await fetchImpl(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`LLM request failed with status ${res.status}`);
    const data = await res.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('') : '';
    if (!text) throw new Error('LLM returned an empty response');
    return parseJson(text);
  }

  return {
    async generateJson({ system, user }) {
      try {
        return await once(system, user);
      } catch {
        await new Promise((r) => setTimeout(r, 600));
        return once(system, user); // one retry, then the error propagates
      }
    },
  };
}

module.exports = { createGeminiLlm, parseJson };
