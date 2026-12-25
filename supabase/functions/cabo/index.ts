import { createClient } from 'npm:@supabase/supabase-js@2';
import { bearbeite } from './regeln.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const kopf = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const lager = {
  async get(code: string) {
    const { data, error } = await db.from('cabo_rooms').select('state,version').eq('code', code).maybeSingle();
    if (error) throw error;
    return data;
  },
  async insert(code: string, state: unknown) {
    await db.from('cabo_rooms').delete().lt('updated_at', new Date(Date.now() - 2 * 864e5).toISOString());
    const { error } = await db.from('cabo_rooms').insert({ code, state });
    if (error && error.code !== '23505') throw error;
    return !error;
  },
  async update(code: string, version: number, state: unknown) {
    const { data, error } = await db.from('cabo_rooms')
      .update({ state, version: version + 1, updated_at: new Date().toISOString() })
      .eq('code', code).eq('version', version).select('code');
    if (error) throw error;
    return data.length === 1;
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: kopf });
  if (req.method !== 'POST') return new Response('{"ok":false}', { status: 405, headers: kopf });
  try {
    const text = await req.text();
    if (text.length > 2000) return new Response('{"ok":false}', { status: 413, headers: kopf });
    return new Response(JSON.stringify(await bearbeite(JSON.parse(text), lager)), { headers: kopf });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: 'Serverfehler, bitte noch einmal versuchen.' }), { status: 500, headers: kopf });
  }
});
