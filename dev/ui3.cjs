const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui3-login*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
function rep(find,repl,label){ if(s.indexOf(find)<0){console.error('FAILED: could not find the '+label+' block, nothing changed');process.exit(1);} s=s.replace(find,repl); }

/* 1. header: profile on the right, no End session */
rep(`  <header>
    <div class="hleft">
      <div class="logo"><span class="mark">T</span> Twiggy Genie</div>
      <div class="session" id="session"></div>
    </div>
    <button class="ghost" id="end">End session</button>
  </header>`,
`  <header>
    <div class="hleft">
      <div class="logo"><span class="mark">T</span> Twiggy Genie</div>
      <div class="session" id="session" hidden></div>
    </div>
    <div class="profile" id="profile">
      <button class="profile-btn" id="profileBtn" type="button" aria-haspopup="true" aria-expanded="false">
        <span class="pf-av" id="pfAv">T</span>
        <span class="pf-txt"><b id="pfEmail">Guest session</b><span id="pfMeta"></span></span>
        <span class="pf-caret" aria-hidden="true">&#9662;</span>
      </button>
      <div class="profile-menu hidden" id="profileMenu">
        <div class="pm-head">
          <span class="pf-av lg" id="pmAv">T</span>
          <div class="pm-id"><b id="pmEmail">Guest session</b><span id="pmAddr"></span></div>
        </div>
        <div class="pm-rows" id="pmRows"></div>
        <button class="pm-logout" id="logout">Log out</button>
      </div>
    </div>
  </header>`,'header');

/* 2. separate sign-in page */
rep(`<div id="app" class="hidden">`,
`<div id="loginPage" class="hidden">
  <div class="login-shell">
    <div class="login-art">
      <div class="logo"><span class="mark">T</span> Twiggy Genie</div>
      <h2>Welcome back</h2>
      <p>Your cart, your diet rules and your order history stay on this account.</p>
      <ul class="login-list">
        <li>Every dish checked against your allergens</li>
        <li>Your budget enforced before checkout</li>
        <li>Nothing ordered without your yes</li>
      </ul>
    </div>
    <div class="login-form">
      <h3>Sign in</h3>
      <p class="sub">Use the email and password you signed up with.</p>
      <div class="field"><label for="lemail">Email</label><input id="lemail" type="email" autocomplete="username" placeholder="you@example.com" /></div>
      <div class="field"><label for="lpassword">Password</label><input id="lpassword" type="password" autocomplete="current-password" placeholder="your password" /></div>
      <button class="btn" id="doLogin">Sign in</button>
      <p class="error hidden" id="loginError"></p>
      <button class="back" id="backToGate" type="button">Back to start</button>
    </div>
  </div>
</div>
<div id="app" class="hidden">`,'login page');

/* 3. profile fields instead of the header chips */
rep(`  sessionEl.innerHTML = '';
  const who = document.createElement('div');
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
  meta.textContent = bits.filter(Boolean).join(' · ');
  txt.appendChild(nm); txt.appendChild(meta);
  who.appendChild(av); who.appendChild(txt);
  sessionEl.appendChild(who);`,
`  sessionEl.innerHTML = '';
  const email = profile.email || 'Guest session';
  const bits = [profile.diet, profile.city, rupees(profile.budget)];
  if (profile.allergens && profile.allergens.length) bits.push('no ' + profile.allergens.join(', '));
  const initial = email.charAt(0).toUpperCase();
  document.getElementById('pfAv').textContent = initial;
  document.getElementById('pmAv').textContent = initial;
  document.getElementById('pfEmail').textContent = email;
  document.getElementById('pmEmail').textContent = email;
  document.getElementById('pfMeta').textContent = bits.filter(Boolean).join(' · ');
  document.getElementById('pmAddr').textContent = profile.address || 'No address saved';
  const rows = [
    ['Diet', profile.diet || '—'],
    ['City', profile.city || '—'],
    ['Budget', rupees(profile.budget)],
    ['Allergens', profile.allergens && profile.allergens.length ? profile.allergens.join(', ') : 'None'],
  ];
  document.getElementById('pmRows').innerHTML = rows.map(function (r) {
    return '<div class="pm-row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>';
  }).join('');
  document.getElementById('profileMenu').classList.add('hidden');
  document.getElementById('loginPage').classList.add('hidden');`,'profile fields');

/* 4. login reads the sign-in page and reports there */
rep(`async function login() {
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || !password) return showGateError('To log in, type your email and password above. To create a new account, use Create account.');`,
`function showLoginError(message) {
  const el = document.getElementById('loginError');
  if (!message) { el.textContent = ''; el.classList.add('hidden'); return; }
  el.textContent = message;
  el.classList.remove('hidden');
}
function openLogin() {
  document.getElementById('loginPage').classList.remove('hidden');
  gate.classList.add('hidden');
  showLoginError('');
  document.getElementById('lemail').value = document.getElementById('email').value.trim();
  setTimeout(function () { document.getElementById('lemail').focus(); }, 60);
}
function closeLogin() {
  document.getElementById('loginPage').classList.add('hidden');
  gate.classList.remove('hidden');
}
async function login() {
  const email = document.getElementById('lemail').value.trim();
  const password = document.getElementById('lpassword').value;
  if (!email || !password) return showLoginError('Type your email and password to sign in.');`,'login fn');

rep(`    showGateError(error.message === 'invalid_credentials' ? 'Wrong email or password.' : 'Log in failed: ' + (error && error.message ? error.message : 'network error'));`,
`    showLoginError(error.message === 'invalid_credentials' ? 'Wrong email or password.' : 'Log in failed: ' + (error && error.message ? error.message : 'network error'));`,'login error');

/* 5. listeners */
rep(`document.getElementById('login').addEventListener('click', login);`,
`document.getElementById('login').addEventListener('click', openLogin);
document.getElementById('doLogin').addEventListener('click', login);
document.getElementById('backToGate').addEventListener('click', closeLogin);
document.getElementById('lpassword').addEventListener('keydown', function (event) { if (event.key === 'Enter') login(); });
document.getElementById('profileBtn').addEventListener('click', function (event) {
  event.stopPropagation();
  const menu = document.getElementById('profileMenu');
  menu.classList.toggle('hidden');
  document.getElementById('profileBtn').setAttribute('aria-expanded', menu.classList.contains('hidden') ? 'false' : 'true');
});
document.addEventListener('click', function (event) {
  const menu = document.getElementById('profileMenu');
  const btn = document.getElementById('profileBtn');
  if (!menu.classList.contains('hidden') && !menu.contains(event.target) && !btn.contains(event.target)) {
    menu.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
  }
});`,'gate login listener');

rep(`document.getElementById('end').addEventListener('click', endSession);`,
`document.getElementById('logout').addEventListener('click', endSession);`,'end listener');

/* 6. styles */
const CSS=`
/*ui3-login*/
#loginPage{min-height:100vh;display:grid;place-items:center;padding:26px 20px}
.login-shell{width:100%;max-width:900px;display:grid;grid-template-columns:1.02fr 1fr;background:#fffdfa;border:1px solid #f3e3d3;border-radius:28px;overflow:hidden;box-shadow:0 34px 80px rgba(150,70,20,.18)}
.login-art{position:relative;padding:38px 34px;color:#fff;display:flex;flex-direction:column;justify-content:center;background-image:linear-gradient(160deg,rgba(22,9,2,.94) 0%,rgba(48,21,7,.86) 60%,rgba(30,12,3,.9) 100%),url(/img/hero-spread.jpg);background-size:cover;background-position:center 42%}
.login-art .logo{margin-bottom:22px}
.login-art h2{font-family:"Fraunces",Georgia,serif;font-size:32px;line-height:1.08;margin:0 0 12px;letter-spacing:-.02em;color:#fff}
.login-art p{font-size:13.5px;line-height:1.6;color:rgba(255,255,255,.9);margin:0 0 20px;max-width:30ch}
.login-list{list-style:none;padding:0;margin:0;display:grid;gap:10px;font-size:12.5px;line-height:1.45;color:rgba(255,255,255,.94)}
.login-list li{display:flex;gap:9px}
.login-list li:before{content:"✓";color:#ffb37a;font-weight:700}
.login-form{padding:38px 34px 30px;display:flex;flex-direction:column;justify-content:center}
.login-form h3{font-family:"Fraunces",Georgia,serif;font-size:26px;margin:0 0 5px;color:#2c1a10;letter-spacing:-.02em}
.login-form .sub{font-size:12.5px;color:#8d6b55;margin:0 0 18px;line-height:1.5}
.login-form .btn{margin-top:8px}
.back{margin:16px auto 0;background:none;border:none;font-family:inherit;font-size:12.5px;font-weight:600;color:#b8560f;cursor:pointer;padding:0}
.back:hover{text-decoration:underline}
.profile{position:relative}
.profile-btn{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #f0e0cf;border-radius:999px;padding:6px 13px 6px 6px;cursor:pointer;font-family:inherit;box-shadow:0 8px 20px rgba(120,60,20,.08);transition:border-color .16s,box-shadow .16s,transform .16s}
.profile-btn:hover{border-color:#f3c9a8;box-shadow:0 14px 28px rgba(120,60,20,.15);transform:translateY(-1px)}
.profile-btn .pf-av{width:32px;height:32px;border-radius:50%;font-size:13px;box-shadow:0 0 0 3px #fff,0 0 0 5px rgba(238,90,18,.16)}
.pf-caret{font-size:9px;color:#b09a86;margin-left:2px}
.profile-menu{position:absolute;right:0;top:calc(100% + 10px);width:286px;background:#fffdfa;border:1px solid #f2e4d6;border-radius:20px;box-shadow:0 28px 64px rgba(90,45,15,.2);padding:16px;z-index:30}
.pm-head{display:flex;align-items:center;gap:11px;padding-bottom:13px;border-bottom:1px solid #f4e8da}
.pm-id{display:flex;flex-direction:column;min-width:0}
.pm-id b{font-size:13px;color:#2c1a10;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-id span{font-size:11px;color:#a08169;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-rows{padding:10px 0 4px}
.pm-row{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;padding:6px 0}
.pm-row span{color:#a08169}
.pm-row b{color:#2c1a10;font-weight:600;text-align:right}
.pm-logout{width:100%;margin-top:8px;border:1px solid #f2ddd0;background:#fff6ef;color:#c0491a;font-family:inherit;font-size:12.5px;font-weight:700;padding:11px;border-radius:12px;cursor:pointer;transition:.16s}
.pm-logout:hover{background:#ffeade;border-color:#f0c3a6}
.pf-av.lg{width:38px;height:38px;font-size:15px}
`;
const k=s.lastIndexOf('</style>');
s=s.slice(0,k)+CSS+s.slice(k);
fs.writeFileSync(html,s);
console.log('patched '+html+': separate sign-in page, profile menu with log out');
process.exit(0);
