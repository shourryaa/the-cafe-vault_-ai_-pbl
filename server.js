const http = require('http');
const fs = require('fs');
const path = require('path');
const querystring = require('querystring');

// Load a local .env file without extra packages.
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const i = trimmed.indexOf('=');
    if (i < 1) continue;
    const key = trimmed.slice(0, i).trim();
    let value = trimmed.slice(i + 1).trim();
    if ((value.startsWith('\"') && value.endsWith('\"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!(key in process.env)) process.env[key] = value;
  }
}

const PORT = process.env.PORT || 3000;
const root = __dirname;
const json = (res, code, body) => { res.writeHead(code, {'Content-Type':'application/json'}); res.end(JSON.stringify(body)); };
const esc = s => String(s ?? '').replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));

async function sendEmail(o) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return {sent:false, configured:false, message:'Add RESEND_API_KEY and EMAIL_FROM to .env'};
  const items = o.items.map(i => `<li>${esc(i.qty)} × ${esc(i.name)}</li>`).join('');
  const r = await fetch('https://api.resend.com/emails', {method:'POST', headers:{'Authorization':`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'}, body:JSON.stringify({from:process.env.EMAIL_FROM,to:[o.email],subject:`The Vault Café — Order ${o.orderId} placed`,html:`<h2>Your order is placed! ✓</h2><p>Hi ${esc(o.name)}, your order <b>${esc(o.orderId)}</b> has been received.</p><p><b>Total:</b> ${esc(o.amount)}<br><b>Payment:</b> ${esc(o.payment)}<br><b>ETA:</b> ${esc(o.delivery)}</p><ul>${items}</ul><p>Deliver to: ${esc(o.address)}</p><p>Thank you for ordering from The Vault Café.</p>`})});
  const payload = await r.json().catch(() => ({}));
  return {sent:r.ok, configured:true, status:r.status, id:payload.id, error:r.ok ? undefined : (payload.message || payload.name || 'Email provider rejected the request')};
}


async function sendSms(o) {
  const sid=process.env.TWILIO_ACCOUNT_SID, token=process.env.TWILIO_AUTH_TOKEN, from=process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) return {sent:false, configured:false};
  const to = o.phone.startsWith('+') ? o.phone : `+91${o.phone}`;
  const body = `The Vault Café: Hi ${o.name}, order ${o.orderId} is placed! Total ${o.amount}. ETA ${o.delivery}. Thank you!`;
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {method:'POST',headers:{'Authorization':`Basic ${auth}`,'Content-Type':'application/x-www-form-urlencoded'},body:querystring.stringify({To:to,From:from,Body:body})});
  return {sent:r.ok, configured:true, status:r.status};
}

const server=http.createServer(async (req,res)=>{
  if(req.method==='POST' && req.url==='/api/notify-order'){
    let raw=''; req.on('data',c=>{raw+=c;if(raw.length>100000)req.destroy()});
    req.on('end',async()=>{try{const o=JSON.parse(raw);if(!o.orderId||!o.name||!o.email||!o.phone)return json(res,400,{error:'Missing required order fields'});const [email,sms]=await Promise.all([sendEmail(o).catch(e=>({sent:false,configured:true,error:e.message})),sendSms(o).catch(e=>({sent:false,configured:true,error:e.message}))]);json(res,200,{ok:true,email,sms});}catch(e){json(res,400,{error:'Invalid request'})}}); return;
  }
  const file=req.url==='/'?'index.html':req.url.slice(1); const safe=path.normalize(file).replace(/^\.\.(\/|\\|$)/,''); const full=path.join(root,safe);
  fs.readFile(full,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found')} const ext=path.extname(full);res.writeHead(200,{'Content-Type':ext==='.html'?'text/html; charset=utf-8':'application/octet-stream'});res.end(data)});
});
server.listen(PORT,()=>console.log(`The Vault Café running at http://localhost:${PORT}`));
