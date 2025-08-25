const SS_IA = {
  visible:false,
  show(){ document.getElementById('ia-panel').classList.remove('hidden'); this.visible=true; },
  hide(){ document.getElementById('ia-panel').classList.add('hidden'); this.visible=false; },
  config(){
    const url = prompt('URL del proxy (Cloudflare Worker / Express):', localStorage.getItem('ia_proxy')||'');
    if(url!==null){ localStorage.setItem('ia_proxy', url); }
    const sys = prompt('Mensaje de sistema (opcional):', localStorage.getItem('ia_sys')||'Eres un asistente clínico que ayuda con redacción. No reemplazas diagnóstico. Responde en español.');
    if(sys!==null){ localStorage.setItem('ia_sys', sys); }
  },
  async send(){
    const provider = document.getElementById('ia-provider').value;
    const text = document.getElementById('ia-input').value.trim(); if(!text) return;
    const chat = document.getElementById('ia-chat');
    chat.insertAdjacentHTML('beforeend', `<div class="ia-msg user">${text}</div>`);
    document.getElementById('ia-input').value='';
    if(provider==='gemini'){ chat.insertAdjacentHTML('beforeend', `<div class="ia-msg assistant">Gemini estará disponible pronto.</div>`); return; }
    const proxy = localStorage.getItem('ia_proxy'); if(!proxy){ alert('Configura el proxy de IA.'); return; }
    const sys = localStorage.getItem('ia_sys')||'';
    const body = { model:'gpt-4o-mini', messages:[ ...(sys?[{role:'system',content:sys}]:[]), {role:'user',content:text} ] };
    try{
      const res = await fetch(proxy, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
      if(!res.ok){ throw new Error('Proxy error'); }
      const data = await res.json();
      const msg = data.choices?.[0]?.message?.content || '(sin respuesta)';
      chat.insertAdjacentHTML('beforeend', `<div class="ia-msg assistant">${msg.replace(/\n/g,'<br>')}</div>`);
      chat.scrollTop = chat.scrollHeight;
    }catch(err){
      chat.insertAdjacentHTML('beforeend', `<div class="ia-msg assistant">Error: ${err.message}</div>`);
    }
  },
  quick(text){ document.getElementById('ia-input').value=text; this.send(); }
};
window.SS_IA = SS_IA;
