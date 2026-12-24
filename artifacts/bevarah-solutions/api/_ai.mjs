// Shared by the AI features. Runs on Google, Azure or AWS, chosen in Vercel's environment variables:
//   AI_PROVIDER   google | azure | aws      (leave empty to switch every AI feature off)
//   AI_API_KEY    the key from that provider
//   AI_MODEL      model name (Azure: your deployment name). It must be able to read images.
//   AI_ENDPOINT   Azure only, e.g. https://your-resource.openai.azure.com
//   AI_REGION     AWS only, e.g. us-east-1
//   AI_DAILY_LIMIT  AI requests allowed per day for the whole site (default 100, maximum 1000)
import { createHash } from 'node:crypto';

const env = process.env;
// The same public values as public/js/config.js.
const SUPABASE_URL = (env.SUPABASE_URL || 'https://eqdijwdtulquxjtjgcec.supabase.co').replace(/\/+$/, '');
const SUPABASE_KEY = env.SUPABASE_KEY || 'sb_publishable_yQ65dhFxeAejruz1YR2gzA_Aux3WS6T';
const DEFAULT_MODEL = { google: 'gemini-3.8-flash', aws: 'amazon.nova-lite-v1:0' };

export const model = () => env.AI_MODEL || DEFAULT_MODEL[env.AI_PROVIDER];
export const ready = () => Boolean(['google', 'azure', 'aws'].includes(env.AI_PROVIDER) && env.AI_API_KEY && model() &&
  (env.AI_PROVIDER !== 'azure' || env.AI_ENDPOINT));
export const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function post(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body), signal: AbortSignal.timeout(40000)
  });
  if (!res.ok) throw new Error(new URL(url).hostname + ' answered ' + res.status + ': ' + (await res.text()).slice(0, 300));
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const readers = {
  async google(prompt, jpeg) {
    const r = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`,
      { 'x-goog-api-key': env.AI_API_KEY }, {
        contents: [{ role: 'user', parts: [...(jpeg ? [{ inline_data: { mime_type: 'image/jpeg', data: jpeg } }] : []), { text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      });
    return r.candidates[0].content.parts.map((p) => p.text || '').join('');
  },
  async azure(prompt, jpeg) {
    const r = await post(env.AI_ENDPOINT.replace(/\/+$/, '') + '/openai/v1/chat/completions', { 'api-key': env.AI_API_KEY }, {
      model: model(), response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt },
        ...(jpeg ? [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + jpeg } }] : [])] }]
    });
    return r.choices[0].message.content;
  },
  async aws(prompt, jpeg) {
    const r = await post(`https://bedrock-runtime.${env.AI_REGION || 'us-east-1'}.amazonaws.com/model/${encodeURIComponent(model())}/converse`,
      { Authorization: 'Bearer ' + env.AI_API_KEY }, {
        messages: [{ role: 'user', content: [...(jpeg ? [{ image: { format: 'jpeg', source: { bytes: jpeg } } }] : []), { text: prompt }] }],
        inferenceConfig: { maxTokens: 1800 }
      });
    return r.output.message.content.map((c) => c.text || '').join('');
  }
};

export const rpc = (name, args) => post(SUPABASE_URL + '/rest/v1/rpc/' + name, { apikey: SUPABASE_KEY }, args);

// Each visitor gets 10 AI requests a day. Only a scrambled daily code is stored, never the address.
export async function allowed(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const who = createHash('sha256').update(day + ip + env.AI_API_KEY).digest('hex').slice(0, 32);
  return rpc('take_ai_check', { p_who: who, p_day_limit: Number(env.AI_DAILY_LIMIT) || 100 });
}

// Sends the prompt (and a picture, if any) and returns the JSON object in the answer.
export async function ask(prompt, jpeg) {
  const text = await readers[env.AI_PROVIDER](prompt, jpeg);
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}
