// Cloudflare Worker proxy for OpenAI Chat Completions
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const body = await request.json();
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{
        'Authorization':'Bearer ' + env.OPENAI_API_KEY,
        'Content-Type':'application/json'
      },
      body: JSON.stringify(body)
    });
    return new Response(resp.body, { status: resp.status, headers: { 'Content-Type':'application/json' } });
  }
}
