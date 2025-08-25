// Simple Express proxy for OpenAI
// Usage: set environment variable OPENAI_API_KEY, then run: node express-proxy.js
import express from 'express';
import fetch from 'node-fetch';
const app = express(); app.use(express.json({limit:'1mb'}));
app.post('/', async (req,res)=>{
  try{
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{
        'Authorization':'Bearer '+process.env.OPENAI_API_KEY,
        'Content-Type':'application/json'
      },
      body: JSON.stringify(req.body||{})
    });
    res.status(r.status).type('application/json');
    r.body.pipe(res);
  }catch(e){ res.status(500).json({error:e.message}); }
});
const port = process.env.PORT || 8787;
app.listen(port, ()=>console.log('Proxy up on '+port));
