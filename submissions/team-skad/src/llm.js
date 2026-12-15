// Local model through Ollama. Output is constrained by a JSON schema AND checked again here.
export const settings = () => ({
  url: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  model: process.env.SPANDA_MODEL || 'qwen3.5:2b',
});

export function extractJson(text) {
  const clean = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  const start = clean.indexOf('{');
  if (start === -1) throw new Error('Model did not return JSON');
  let depth = 0, inString = false;
  for (let i = start; i < clean.length; i++) {
    const c = clean[i];
    if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; }
    else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(clean.slice(start, i + 1));
  }
  throw new Error('Model returned incomplete JSON');
}

export async function chat(messages, schema) {
  const { url, model } = settings();
  const body = { model, messages, stream: false, think: false, options: { temperature: 0, num_ctx: 4096 } };
  if (schema) body.format = schema;
  let res;
  try {
    res = await fetch(`${url}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  } catch (e) {
    throw new Error(`Cannot reach Ollama at ${url}. Start Ollama, then run: ollama pull ${model}  (${e.message})`);
  }
  if (!res.ok) throw new Error(`Ollama error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).message?.content ?? '';
}

export const withSchema = (system, schema) => `${system}\nReply with JSON only, matching this schema:\n${JSON.stringify(schema)}`;

export async function chatJson(system, user, schema) {
  const messages = [
    { role: 'system', content: withSchema(system, schema) },
    { role: 'user', content: user },
  ];
  return extractJson(await chat(messages, schema));
}
