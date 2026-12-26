const fs=require('fs');
const p='server/public/index.html';
let h=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const CSS = `  :root {
    --ink:#0f1115; --muted:#6b7280; --line:#e8eaef; --bg:#f6f7f9; --card:#fff;
    --brand:#ff5a1f; --brand2:#ff8a3d; --brand-soft:#fff2ec; --ok:#0f9d6a;
    --shadow:0 1px 2px rgba(16,24,40,.06), 0 8px 24px rgba(16,24,40,.06);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: var(--ink);
    background:
      radial-gradient(1200px 600px at 10% -10%, #fff4ee, transparent 60%),
      radial-gradient(900px 500px at 100% 0, #eef2ff, transparent 55%),
      var(--bg);
    display: flex; flex-direction: column;
  }
  header {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 16px 24px; background: rgba(255,255,255,.82); backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 5;
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 17px; letter-spacing: -.01em; }
  .dot { width: 12px; height: 12px; border-radius: 50%; background: linear-gradient(135deg, var(--brand), var(--brand2)); box-shadow: 0 0 0 4px var(--brand-soft); }
  .who { font-size: 12.5px; color: var(--muted); background: #f2f4f7; border: 1px solid var(--line); padding: 6px 12px; border-radius: 999px; }
  main { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) 380px; min-height: 0; }
  .chat { display: flex; flex-direction: column; min-height: 0; }
  .log { flex: 1; overflow-y: auto; padding: 26px 26px 8px; display: flex; flex-direction: column; gap: 12px; }
  .msg { max-width: min(72ch, 78%); padding: 12px 15px; border-radius: 16px; line-height: 1.55; font-size: 14.5px; box-shadow: var(--shadow); }
  .msg.user { align-self: flex-end; background: linear-gradient(135deg, var(--brand), var(--brand2)); color: #fff; border-bottom-right-radius: 6px; }
  .msg.bot { align-self: flex-start; background: var(--card); border: 1px solid var(--line); border-bottom-left-radius: 6px; }
  .msg.bot b { font-weight: 700; }
  .msg.bot code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: #f4f5f7; padding: 1px 5px; border-radius: 6px; }
  .msg.bot ul { margin: 6px 0 0; padding-left: 18px; }
  .tool {
    align-self: flex-start; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px;
    color: #475467; background: #fff; border: 1px solid var(--line); border-left: 3px solid var(--brand2);
    border-radius: 10px; padding: 7px 11px; max-width: 86%; overflow-wrap: anywhere;
  }
  .tool b { color: var(--brand); font-weight: 700; }
  .composer { display: flex; gap: 10px; padding: 14px 22px 18px; }
  .composer input {
    flex: 1; padding: 14px 18px; border: 1px solid var(--line); border-radius: 999px;
    font-size: 14.5px; font-family: inherit; outline: none; background: #fff; box-shadow: var(--shadow);
  }
  .composer input:focus { border-color: var(--brand); box-shadow: 0 0 0 4px var(--brand-soft); }
  button {
    font-family: inherit; font-size: 14px; font-weight: 700; cursor: pointer; border: none; border-radius: 999px;
    padding: 13px 22px; background: linear-gradient(135deg, var(--brand), var(--brand2)); color: #fff; box-shadow: var(--shadow);
  }
  button:disabled { opacity: .5; cursor: default; }
  aside { padding: 22px; overflow-y: auto; border-left: 1px solid var(--line); background: rgba(255,255,255,.62); }
  h2 { font-size: 11.5px; text-transform: uppercase; letter-spacing: .09em; color: var(--muted); margin: 0 0 10px; font-weight: 700; }
  .card { background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 14px; box-shadow: var(--shadow); margin-bottom: 16px; }
  .setup { display: flex; flex-direction: column; gap: 10px; }
  .setup label { font-size: 12px; color: var(--muted); display: flex; flex-direction: column; gap: 5px; font-weight: 600; }
  .setup select, .setup input {
    padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; font-size: 13.5px;
    font-family: inherit; outline: none; background: #fff; color: var(--ink);
  }
  .cart-item { display: flex; justify-content: space-between; gap: 10px; font-size: 13.5px; padding: 9px 0; border-bottom: 1px dashed var(--line); }
  .cart-total { display: flex; justify-content: space-between; font-weight: 800; padding-top: 12px; font-size: 15px; }
  .pill { display: inline-block; font-size: 11px; padding: 4px 10px; border-radius: 999px; background: var(--brand-soft); color: var(--brand); font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
  .empty { color: var(--muted); font-size: 13px; }
  .status { font-size: 13px; color: var(--ok); font-weight: 700; margin: 0 0 14px; }
`;
const start=h.indexOf('<style>');
const end=h.indexOf('</style>');
if(start<0||end<0){console.log('STYLE BLOCK NOT FOUND');}
else { h = h.slice(0,start) + '<style>\n' + CSS + h.slice(end); fs.writeFileSync(p,h); console.log('css replaced'); }
