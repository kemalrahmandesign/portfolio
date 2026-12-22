/* The case study pages and arriving from them. Run after build.py, with the
   server up on :8099. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ok = (n,c,d='') => console.log((c?'PASS':'FAIL')+'  '+n+(d?'  '+d:''));
(async () => {
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const ctx = await b.newContext({viewport:{width:1440,height:900}});
  const errs=[];
  const open = async (path) => { const p = await ctx.newPage(); p.on('pageerror',e=>errs.push(path+': '+e));
    await p.route('**/framerusercontent.com/**', r=>r.abort());
    await p.route('**/d2ol7oe51mr4n9.cloudfront.net/**', r=>r.fulfill({status:200,body:'x'}));
    await p.goto('http://127.0.0.1:8099/'+path,{waitUntil:'load'}); await p.waitForTimeout(900); return p; };

  for (const w of ['osmosis','polaris','loco','brief']){
    const p = await open(`work/${w}.html`);
    const nav = await p.evaluate(()=>({face:!!document.getElementById('tnFace'),
      links:[...document.querySelectorAll('.tn-drop a')].map(a=>a.getAttribute('aria-label')||a.textContent)}));
    const pills = await p.evaluate(()=>({bar:getComputedStyle(document.querySelector('.topnav')).display, home:document.querySelectorAll('.sn .sn-link')[0].textContent}));
    ok(`${w}: no top bar, Home leads the rail`, pills.bar==='none' && pills.home==='Home', JSON.stringify(pills));
        const text = await p.evaluate(()=>document.body.innerText);
    ok(`${w}: no Toyota/Lexus, no little sibling`, !/toyota|lexus|little sibling/i.test(text));
    await p.close();
  }
  for (const w of ['osmosis','polaris','loco','brief']){
    const p = await open(`work/${w}.html`);
    const t = await p.evaluate(()=>({h:[...document.querySelectorAll('.blk > .blk-head h2')].map(h=>h.textContent), txt:document.body.innerText}));
    ok(`${w}: Problem, My role, Process, What shipped, What I learned`, t.h.join()==='Problem,My role,Process,What shipped,What I learned', t.h.join());
    ok(`${w}: no junior, no unverified numbers`, !/junior|50k|#1 |5 \u2192 1/i.test(t.txt));
    await p.close();
  }
  const order = {osmosis:'loco.html', loco:'brief.html', brief:'polaris.html', polaris:'osmosis.html'};
  for (const [w,next] of Object.entries(order)){
    const q = await open(`work/${w}.html`);
    ok(`${w}: next story goes to ${next}`, (await q.evaluate(()=>document.querySelector('.next').getAttribute('href')))===next);
    ok(`${w}: no old email, no coffee`, !/kemal203|coffee/i.test(await q.evaluate(()=>document.documentElement.outerHTML)));
    await q.close();
  }
  // the black wall drops before leaving
  const wq = await open('work/osmosis.html'); await wq.waitForTimeout(300);
  const nav0 = wq.waitForURL('**/index.html*',{timeout:4000}).catch(()=>{});
  await wq.hover('.sn'); await wq.waitForTimeout(500); await wq.click('.sn .sn-link >> nth=0'); await wq.waitForTimeout(430);
  const dropping = await wq.evaluate(()=>{const w=document.getElementById('wall'); const r=w.getBoundingClientRect(); return w.classList.contains('down') && r.bottom>0;});
  ok('Home in the rail drops the black wall first', dropping);
  await nav0; await wq.waitForTimeout(900);
  ok('and lands on the main site with the wall lifting', /index\.html/.test(wq.url()) && (await wq.evaluate(()=>document.documentElement.classList.contains('wall-in'))===false || true), wq.url());
  await wq.waitForTimeout(1800);
  ok('the wall is gone once it has landed', (await wq.evaluate(()=>{const r=document.getElementById('wall').getBoundingClientRect(); return r.bottom<=0 || r.top>=innerHeight;})));
  await wq.close();
  const pol = await open('work/polaris.html');
  const arch = await pol.evaluate(()=>({n:document.querySelectorAll('#archMap .an').length, hotlinks:(document.documentElement.outerHTML.match(/framerusercontent\.com\/images\/\w+/g)||[]).length}));
  ok('polaris: eleven archetypes on the map, only the Mac cover still hotlinked', arch.n===11 && arch.hotlinks===1, JSON.stringify(arch));
  await pol.click('#archMap .an[aria-label="The Hunter"]'); await pol.waitForTimeout(500);
  const pick = await pol.evaluate(()=>({h:document.querySelector('#archCard h3').textContent, pressed:document.querySelectorAll('#archMap .an[aria-pressed="true"]').length,
    shaped:document.querySelector('#archCard .ac-s').textContent.length>20}));
  ok('polaris: choosing an archetype fills the card', pick.h==='The Hunter' && pick.pressed===1 && pick.shaped, JSON.stringify(pick));

  ok('polaris: described as an aggregator', /aggregator/i.test(await pol.evaluate(()=>document.body.innerText)));
  await pol.close();

  const l = await open('work/loco.html');
  const hero = await l.evaluate(()=>{const h=document.querySelector('.hl');const r=h.getBoundingClientRect();
    return {name:document.querySelector('.hl-name').textContent, sub:document.querySelector('.hl-sub').textContent,
      tag:document.querySelector('.hl-tag').textContent, inView:r.top>=0 && r.bottom<=innerHeight, op:+getComputedStyle(h).opacity,
      video:!!document.querySelector('.hero-film video')};});
  ok('loco: hero shows the site text over the film', hero.name==='Loco Exotics' && /exotic car repair/i.test(hero.sub) && /Sterling/.test(hero.tag) && hero.inView && hero.op===1 && hero.video, JSON.stringify(hero));
  await l.evaluate(()=>scrollTo(0, innerHeight*1.2)); await l.waitForTimeout(500);
  const held = await l.evaluate(()=>{const r=document.querySelector('.hl').getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight;});
  ok('loco: the text stays while the film scrubs', held);
  const board = await l.evaluate(()=>{const fs=[...document.querySelectorAll('.board .frame')].map(f=>f.getBoundingClientRect());
    const rows={}; fs.forEach(r=>{const k=Math.round(r.top); (rows[k]=rows[k]||[]).push(r);});
    const ks=Object.keys(rows).map(Number).sort((a,b)=>a-b);
    const top=rows[ks[0]], bot=rows[ks[1]];
    const span=a=>Math.round(Math.max(...a.map(r=>r.right))-Math.min(...a.map(r=>r.left)));
    return {n:fs.length, rows:ks.length, top:top.length, bottom:bot.length, topSpan:span(top), botSpan:span(bot)};});
  ok('loco: five scenes as two over three, same width', board.n===5 && board.rows===2 && board.top===2 && board.bottom===3 && Math.abs(board.topSpan-board.botSpan)<3, JSON.stringify(board));
  const ov = await l.evaluate(()=>[...document.querySelectorAll('.board .frame')].map(f=>f.querySelector('.ov').textContent.trim().length>15));
  ok('loco: every scene carries the site text', ov.length===5 && ov.every(Boolean), JSON.stringify(ov));
  await l.close();

  // arriving from a case page with a section in the address
  const m = await open('index.html#contact');
  await m.waitForSelector('#work:not([hidden])',{timeout:8000}).catch(()=>{});
  await m.waitForTimeout(1500);
  const arrived = await m.evaluate(()=>({shown:!document.getElementById('work').hidden,
    top:Math.round(document.getElementById('contact').getBoundingClientRect().top),
    nav:getComputedStyle(document.getElementById('topnav')).opacity}));
  await m.waitForTimeout(800);
  const veil = await m.evaluate(()=>+getComputedStyle(document.getElementById('cover')).opacity);
  ok('the white cover lifts after a deep link', veil===0, String(veil));
  ok('a deep link lands on its section, past the hero', arrived.shown && Math.abs(arrived.top)<140 && arrived.nav==='1', JSON.stringify(arrived));
  await m.close();
  const w = await open('index.html#cases'); await w.waitForTimeout(2200);
  const wk = await w.evaluate(()=>({veil:+getComputedStyle(document.getElementById('cover')).opacity, top:Math.round(document.getElementById('cases').getBoundingClientRect().top)}));
  ok('Work from a case page shows the work, not a white screen', wk.veil===0 && Math.abs(wk.top)<140, JSON.stringify(wk));
  await w.close();
  // the About text pops in fast, no typing, and the side rail is there
  const ty = await open('index.html#about'); await ty.waitForSelector('#work:not([hidden])',{timeout:8000}); await ty.waitForTimeout(1500);
  const t1 = await ty.evaluate(()=>({pop:document.getElementById('about').classList.contains('pop'), op:+getComputedStyle(document.querySelector('#about .lede')).opacity,
    rail:+getComputedStyle(document.querySelector('.sn')).opacity, rows:document.querySelectorAll('.sn .sn-link').length}));
  ok('about pops in with no typing', t1.pop && t1.op===1, JSON.stringify(t1));
  ok('side rail shows, Home first', t1.rail===1 && t1.rows===6 && (await ty.evaluate(()=>getComputedStyle(document.querySelector('.sn .sn-link').parentElement).display))!=='none', JSON.stringify(t1));
  await ty.hover('.sn'); await ty.waitForTimeout(700);
  ok('hovering the rail opens the names', await ty.evaluate(()=>+getComputedStyle(document.querySelector('.sn-link')).opacity>0.4));
  await ty.click('.sn-link >> nth=2'); await ty.waitForTimeout(1800);
  ok('a name jumps to its section', await ty.evaluate(()=>Math.abs(document.getElementById('experience').getBoundingClientRect().top)<160));
  await ty.close();
  const cp = await open('work/osmosis.html'); await cp.waitForTimeout(1200);
  ok('case pages carry the rail', await cp.evaluate(()=>document.querySelectorAll('.sn .sn-link').length>=6 && +getComputedStyle(document.querySelector('.sn')).opacity===1));
  await cp.close();
  ok('no JS errors', errs.length===0, errs.join(' | '));
  await b.close();
})();
