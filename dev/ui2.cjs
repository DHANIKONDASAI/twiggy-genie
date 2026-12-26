const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*chat-polish*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
function rep(find,repl,label){ if(s.indexOf(find)<0){console.error('FAILED: could not find the '+label+' block, nothing changed');process.exit(1);} s=s.replace(find,repl); }

/* 1. real session check on load instead of trusting localStorage */
rep(`try {
  const saved = JSON.parse(localStorage.getItem('twiggy-session') || 'null');
  if (saved && saved.token && saved.profile) enterSession(saved.token, saved.profile);
} catch (e) {}`,
`(async function restore() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('twiggy-session') || 'null'); } catch (e) {}
  if (!saved || !saved.token || !saved.profile) return;
  let keep = true;
  try {
    const res = await fetch('/api/auth/me', { headers: { authorization: 'Bearer ' + saved.token } });
    if (res.status === 401 || res.status === 403) keep = false;
    else if (res.ok) {
      const data = await res.json();
      const u = data.user || data;
      if (u && u.email) saved.profile = Object.assign({}, saved.profile, {
        email: u.email, diet: u.diet || saved.profile.diet, city: u.city || saved.profile.city,
        budget: u.budget || saved.profile.budget, allergens: u.allergens || saved.profile.allergens,
        address: u.address || saved.profile.address,
      });
    }
  } catch (error) {}
  if (keep) enterSession(saved.token, saved.profile);
  else { try { localStorage.removeItem('twiggy-session'); } catch (e) {} }
})();`,'restore');

/* 2. profile block instead of grey chips */
rep(`  if (profile.email) sessionEl.appendChild(chip(profile.email));
  sessionEl.appendChild(chip(profile.diet, true));
  sessionEl.appendChild(chip(profile.city));
  sessionEl.appendChild(chip(rupees(profile.budget)));
  if (profile.allergens && profile.allergens.length) sessionEl.appendChild(chip('no ' + profile.allergens.join(', ')));`,
`  const who = document.createElement('div');
  who.className = 'who';
  const av = document.createElement('div');
  av.className = 'pf-av';
  av.textContent = (profile.email || 'g').charAt(0).toUpperCase();
  const txt = document.createElement('div');
  txt.className = 'pf-txt';
  const nm = document.createElement('b');
  nm.textContent = profile.email || 'Guest session';
  const meta = document.createElement('span');
  const bits = [profile.diet, profile.city, rupees(profile.budget)];
  if (profile.allergens && profile.allergens.length) bits.push('no ' + profile.allergens.join(', '));
  meta.textContent = bits.filter(Boolean).join(' \u00b7 ');
  txt.appendChild(nm); txt.appendChild(meta);
  who.appendChild(av); who.appendChild(txt);
  sessionEl.appendChild(who);`,'profile');

/* 3. show the real reason instead of a generic line */
rep(`    showGateError(error.message === 'invalid_credentials' ? 'Wrong email or password.' : 'Could not log in. Is the server running?');`,
`    showGateError(error.message === 'invalid_credentials' ? 'Wrong email or password.' : 'Log in failed: ' + (error && error.message ? error.message : 'network error'));`,'login error');
rep(`    showGateError(error.message === 'email_taken' ? 'That email already has an account. Use Log in.' : 'Could not create the account. Is the server running?');`,
`    showGateError(error.message === 'email_taken' ? 'That email already has an account. Use Log in.' : 'Sign up failed: ' + (error && error.message ? error.message : 'network error'));`,'signup error');

/* 4. chat screen polish */
const CSS=`
/*chat-polish*/
body{background:linear-gradient(160deg,#fff8f0 0%,#fbe6d2 46%,#f6d2b3 100%)!important}
header{background:rgba(255,253,250,.78);border-bottom:1px solid rgba(255,255,255,.7);box-shadow:0 10px 30px rgba(120,60,20,.06);padding:14px 26px}
header .logo{color:#2c1a10;font-family:"Fraunces",Georgia,serif;font-size:17px;letter-spacing:-.01em}
header .logo .mark{background:linear-gradient(160deg,#ff8a3d,#ee5a12);color:#fff;border-radius:11px;box-shadow:0 8px 18px rgba(238,90,18,.32)}
.who{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #f0e0cf;border-radius:999px;padding:6px 16px 6px 6px;box-shadow:0 8px 20px rgba(120,60,20,.08)}
.pf-av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;background:linear-gradient(150deg,#ff9a4d,#e8501c);box-shadow:0 6px 14px rgba(232,80,28,.32)}
.pf-txt{display:flex;flex-direction:column;line-height:1.25}
.pf-txt b{font-size:12.5px;color:#2c1a10;font-weight:700;letter-spacing:-.01em}
.pf-txt span{font-size:10.5px;color:#a08169;font-weight:600}
.ghost{border-radius:999px;padding:9px 16px;border:1px solid #efdccb;color:#8a6a55;background:#fffdfa}
.ghost:hover{border-color:#e8501c;color:#e8501c}
main{grid-template-columns:minmax(0,1fr) 356px}
.log{padding:26px 28px 8px;gap:16px;background:none}
.bubble{font-size:14.5px;line-height:1.62;border-radius:18px;box-shadow:0 10px 26px rgba(120,60,20,.07)}
.turn.bot .bubble{background:#fffdfa;border:1px solid #f2e4d6;border-top-left-radius:7px}
.turn.user .bubble{background:linear-gradient(150deg,#ff9a4d,#e8501c);border-top-right-radius:7px;box-shadow:0 12px 26px rgba(232,80,28,.26)}
.tool{border-radius:12px;border:1px solid #f2e4d6;border-left:3px solid #f59b32;background:rgba(255,255,255,.8);font-size:11px}
.suggest{padding:2px 28px 10px}
.suggest button{background:rgba(255,255,255,.9);border:1px solid #f2e0cd;color:#8a6a55;border-radius:999px;padding:9px 14px;font-size:12.5px;box-shadow:0 6px 16px rgba(120,60,20,.06)}
.suggest button:hover{border-color:#e8501c;color:#e8501c;background:#fff}
.composer{padding:8px 28px 24px;gap:10px}
.composer input{border-radius:999px;padding:16px 22px;border:1px solid #f0dfcd;background:#fffdfa;box-shadow:inset 0 1px 2px rgba(120,70,30,.06),0 10px 26px rgba(120,60,20,.07)}
.composer .send{border-radius:999px;padding:16px 26px;background:linear-gradient(150deg,#ff9a4d,#e8501c);box-shadow:0 12px 26px rgba(232,80,28,.3)}
aside{background:rgba(255,255,255,.5);border-left:1px solid rgba(255,255,255,.8);padding:22px}
.panel{background:#fffdfa;border:1px solid #f2e4d6;border-radius:20px;padding:16px 17px;box-shadow:0 14px 34px rgba(120,60,20,.08)}
.panel h3{font-size:10.5px;letter-spacing:.12em;color:#a08169}
`;
const k=s.lastIndexOf('</style>');
s=s.slice(0,k)+CSS+s.slice(k);
fs.writeFileSync(html,s);
console.log('patched '+html+': profile block, real session check, real error text, chat polish');
process.exit(0);
