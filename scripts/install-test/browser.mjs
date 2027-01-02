// A person at the browser: clicks by what is written, fills by what the field is called. Chrome over its own debugging
// protocol - no packages. Every step waits for its element; a step that can't be done fails with a picture.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROMES = [process.env.CHROME_BIN, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];

// in the page: the visible elements, the topmost dialog first
const HELPERS = `
window.__t = (e) => (e.innerText || e.value || '').trim().replace(/\\s+/g, ' ');
window.__root = () => [...document.querySelectorAll('.modal.show')].pop() ?? document;
window.__find = (text, sel) => {
  const all = [...__root().querySelectorAll(sel)].filter((e) => e.offsetParent && !e.disabled);
  const named = (e) => [__t(e), e.title, e.getAttribute('aria-label')].filter(Boolean);
  return all.find((e) => named(e).includes(text)) ?? all.find((e) => named(e).some((n) => n.startsWith(text)));
};
window.__field = (name) => {
  const all = [...__root().querySelectorAll('input,select,textarea')].filter((e) => e.offsetParent);
  const of = (e) => [e.placeholder, e.getAttribute('aria-label'), ...[...(e.labels ?? [])].map(__t), e.closest('.input-group')?.querySelector('.input-group-text')?.innerText,
    (e.closest('div.mb-3, div.mb-2, .col, td, tr') ?? e.parentElement)?.querySelector('label, .form-label, .small')?.innerText, e.previousElementSibling?.innerText, e.parentElement?.previousElementSibling?.innerText]
    .filter(Boolean).map((s) => s.trim());
  return all.find((e) => of(e).includes(name)) ?? all.find((e) => of(e).some((n) => n.startsWith(name)));
};
window.__set = (e, v) => {
  const p = e.tagName === 'SELECT' ? HTMLSelectElement : e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(p.prototype, 'value').set.call(e, v);
  e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
};`;

export async function openBrowser(shotsDir, log) {
  const bin = CHROMES.find((b) => b && fs.existsSync(b));
  if (!bin) throw new Error("no Chrome found - set CHROME_BIN");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "install-test-"));
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", "--remote-debugging-port=0", "--window-size=1400,1000", "--lang=en-US", `--user-data-dir=${profile}`];
  if (process.getuid?.() === 0) args.push("--no-sandbox"); // in a container; only the pages of this test are opened
  const chrome = spawn(bin, [...args, "about:blank"], { stdio: "ignore" });
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(200);
    try {
      const port = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch { /* not up yet */ }
  }
  if (!target) throw new Error("Chrome did not start");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  const pageErrors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d);
    waiting.delete(d.id);
    if (d.method === "Runtime.exceptionThrown") pageErrors.push(String(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).split("\n")[0]);
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: HELPERS });

  const js = async (expression) => {
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result?.exceptionDetails) throw new Error(`in the page: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
    return result?.result?.value;
  };
  let n = 0;
  const shot = async (name) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(shotsDir, `${String(++n).padStart(2, "0")}-${name}.png`), Buffer.from(r.result.data, "base64"));
  };
  // until `expression` is true; else a picture and what the page says
  const until = async (what, expression, timeoutS = 20) => {
    const end = Date.now() + timeoutS * 1000;
    for (;;) {
      try { if (await js(expression)) return; } catch (e) { if (Date.now() > end) throw e; }
      if (Date.now() > end) break;
      await sleep(300);
    }
    await shot("failed");
    throw new Error(`${what}: not in ${timeoutS} s. The page: ${String(await js("document.body.innerText")).replace(/\s+/g, " ").slice(0, 600)}`);
  };
  const q = JSON.stringify;
  const CLICKABLE = "button,a,[role=button],[role=tab],.nav-link,label";
  return {
    js, shot, pageErrors,
    open: async (url) => { log(`open ${url}`); await send("Page.navigate", { url }); await sleep(800); },
    see: async (text, timeoutS) => { await until(`see "${text}"`, `document.body?.innerText.toLowerCase().includes(${q(text.toLowerCase())})`, timeoutS); log(`see "${text}"`); },
    until,
    click: async (text, sel = CLICKABLE) => {
      await until(`click "${text}"`, `(()=>{const e=__find(${q(text)},${q(sel)});if(!e)return false;e.scrollIntoView({block:'center'});e.click();return true})()`);
      log(`click "${text}"`);
      await sleep(700);
    },
    // a button in the table's row that has this text
    clickInRow: async (row, button) => {
      await until(`click "${button}" in the row "${row}"`, `(()=>{const r=[...__root().querySelectorAll('tbody tr')].find(r=>r.offsetParent&&r.innerText.includes(${q(row)}));const e=r&&[...r.querySelectorAll('button,a')].find(b=>[b.innerText,b.title,b.getAttribute('aria-label')].some(x=>(x??'').toLowerCase().includes(${q(button.toLowerCase())})));if(!e)return false;e.click();return true})()`);
      log(`click "${button}" in the row "${row}"`);
      await sleep(700);
    },
    // the button of the nearest block that names `title` (a row or a card of the Library)
    clickInRowOrCard: async (title, button) => {
      await until(`click "${button}" of "${title}"`, `(()=>{const e=[...__root().querySelectorAll('button,a')].filter(b=>b.offsetParent&&__t(b).startsWith(${q(button)})).find(b=>{for(let p=b.parentElement,i=0;p&&i<8;p=p.parentElement,i++){if([...p.querySelectorAll('button,a')].filter(x=>__t(x).startsWith(${q(button)})).length>1)return false;if(p.innerText.includes(${q(title)}))return true}return false});if(!e)return false;e.click();return true})()`);
      log(`click "${button}" of "${title}"`);
      await sleep(700);
    },
    fill: async (field, value, secret = false) => {
      await until(`fill "${field}"`, `(()=>{const e=__field(${q(field)});if(!e)return false;let v=${q(String(value))};if(e.tagName==='SELECT'){const o=[...e.options].find(o=>o.text.trim()===v)??[...e.options].find(o=>o.text.trim().startsWith(v));if(!o)return false;v=o.value}__set(e,v);return true})()`);
      log(`fill "${field}"${secret ? "" : ` - ${value}`}`);
      await sleep(400);
    },
    close: async () => {
      ws.close();
      chrome.kill();
      await sleep(500);
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
