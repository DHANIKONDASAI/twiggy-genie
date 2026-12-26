const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
function patch(){
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui10-retry*/')>=0){console.log('already patched - nothing to do');return;}

 const fetchOld=`    const res = await fetch('/api/genie/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.token },
      body: JSON.stringify({ messages: state.messages }),
    });
    if (!res.ok || !res.body) throw new Error('chat failed');`;
 const fetchNew=`    let res = null;
    let lastStatus = 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch('/api/genie/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.token },
        body: JSON.stringify({ messages: state.messages }),
      });
      lastStatus = res.status;
      if (res.ok) break;
      if (res.status === 429 || res.status === 503 || res.status >= 500) {
        bubble.innerHTML = renderMarkdown(attempt === 0 ? 'Genie is busy for a second, trying again...' : 'Still trying...');
        await new Promise(function (r) { setTimeout(r, 900 + attempt * 1200); });
        continue;
      }
      break;
    }
    if (!res || !res.ok || !res.body) throw new Error(lastStatus === 503 || lastStatus === 429 ? 'busy' : 'chat failed');`;
 if(s.indexOf(fetchOld)<0){console.error('FAILED: could not find the chat request block, nothing changed');process.exit(1);}
 s=s.replace(fetchOld,fetchNew);

 const errOld="bubble.innerHTML = renderMarkdown(reply || 'Something went wrong. Is the server still running?');";
 const errNew="bubble.innerHTML = renderMarkdown(reply || (String(error && error.message) === 'busy' ? 'The AI provider is overloaded right now (503). Give it a minute and hit Send again. Your cart is safe.' : 'Something went wrong. Is the server still running?'));";
 if(s.indexOf(errOld)>=0) s=s.replace(errOld,errNew);

 const lockOld="      card.querySelector('.dc-add').classList.add('added');";
 const lockNew="      card.querySelector('.dc-add').classList.add('added');\n      card.querySelector('.dc-add').disabled = true;";
 if(s.indexOf(lockOld)<0){console.error('FAILED: could not find the Add feedback block, nothing changed');process.exit(1);}
 s=s.replace(lockOld,lockNew);

 const unlockOld="  var btn = document.getElementById('confirmOrder');\n  if (btn) {\n    btn.addEventListener('click', function () {\n      btn.disabled = true;\n      btn.textContent = 'Placing order...';";
 const unlockNew="  document.querySelectorAll('.dc-add').forEach(function (b) { b.disabled = false; b.classList.remove('added'); b.textContent = 'Add'; });\n  var btn = document.getElementById('confirmOrder');\n  if (btn) {\n    btn.addEventListener('click', function () {\n      btn.disabled = true;\n      btn.textContent = 'Placing order...';";
 if(s.indexOf(unlockOld)<0){console.error('FAILED: could not find the cart render block, nothing changed');process.exit(1);}
 s=s.replace(unlockOld,unlockNew);

 s=s.replace('</body>','<script>/*ui10-retry*/</script>\n</body>');
 fs.writeFileSync(html,s);
 console.log('patched '+html+': chat retries when the AI provider is busy, and Add cannot be double-tapped');
}
patch();
