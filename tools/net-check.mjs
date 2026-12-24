// End-to-end check of a real online match: two windows of one headless Chrome play each other through PeerJS (needs internet for the library and signalling).
//   node tools/net-check.mjs [http://127.0.0.1:4192] [screenshot-prefix]
// It joins, drops the link in several ways and checks that the match survives. Exit code 1 if anything fails.
import {spawn} from 'node:child_process';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [base='http://127.0.0.1:4192',shots='']=process.argv.slice(2),PORT=9451;
const dir=mkdtempSync(join(tmpdir(),'gbnet-')),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',`--remote-debugging-port=${PORT}`,`--user-data-dir=${dir}`,'--window-size=640,400','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','about:blank'],{stdio:'ignore'});
const quit=code=>{chrome.kill();setTimeout(()=>{try{rmSync(dir,{recursive:true,force:true});}catch{}process.exit(code);},400);};
const errors=[];
async function connect(url){const ws=new WebSocket(url);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const wait=new Map();
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(wait.has(d.id)){wait.get(d.id)(d);wait.delete(d.id);}if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description?.slice(0,300)||d.params.exceptionDetails.text);};
  return (method,params={})=>new Promise(r=>{wait.set(++id,r);ws.send(JSON.stringify({id,method,params}));});}
async function page(browser,url){
  const {result:{targetId}}=await browser('Target.createTarget',{url:'about:blank',newWindow:true});
  const cdp=await connect(`ws://127.0.0.1:${PORT}/devtools/page/${targetId}`);await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Emulation.setFocusEmulationEnabled',{enabled:true});
  await cdp('Emulation.setDeviceMetricsOverride',{width:640,height:400,deviceScaleFactor:1,mobile:false});
  const p={cdp,async js(code){const r=await cdp('Runtime.evaluate',{expression:`(async()=>{${code}})()`,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||'eval failed');return r.result?.result?.value;},
    async until(expr,ms=20000){const end=Date.now()+ms;while(Date.now()<end){try{if(await p.js(`return !!(${expr})`))return true;}catch{}await sleep(120);}return false;},
    async shot(name){if(!shots)return;await p.js('window.drawing=true');await sleep(900);const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:85});writeFileSync(`${shots}-${name}.jpg`,Buffer.from(r.result.data,'base64'));await p.js('window.drawing=false');}};
  await cdp('Page.navigate',{url});if(!await p.until("typeof __brawl==='object'&&!document.getElementById('loading')",40000))throw Error('page did not load');return p;
}
let failed=0;const check=(name,ok,extra='')=>{console.log((ok?'PASS ':'FAIL ')+name+(extra?'  '+extra:''));if(!ok)failed++;};
const summary=p=>p.js("const w=__brawl.world,n=__brawl.net;return {tick:w.tick,round:w.round,hp:w.fighters.map(f=>f.hp|0),online:!!w.online,role:n.role,phase:n.phase,started:n.started,select:!document.getElementById('select').hidden,status:document.getElementById('netStatus').textContent}");
const tick=p=>p.js('return __brawl.world.tick');
async function playing(host,guest,ms=15000){   // both clocks advance
  const end=Date.now()+ms;while(Date.now()<end){const a=[await tick(host),await tick(guest)];await sleep(600);const b=[await tick(host),await tick(guest)];if(b[0]>a[0]&&b[1]>a[1])return true;}return false;}
try{
  let info;for(let i=0;i<60&&!info;i++){try{info=await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();}catch{await sleep(200);}}
  const browser=await connect(info.webSocketDebuggerUrl),url=base+'/three-preview.html?debug&tripo=0';   // the light bodies: this checks the link, not the art
  const [host,guest]=await Promise.all([page(browser,url),page(browser,url)]);
  // Both windows share one software GPU process, and one that keeps drawing starves the other (a reload took 90 s): draw only for screenshots.
  const light=p=>p.js('const r=__brawl.renderer;window.draw=r.render.bind(r);window.drawing=false;r.render=(...a)=>{if(window.drawing)draw(...a);}');await light(host);await light(guest);
  await host.js("document.getElementById('host3d').click()");
  if(!await host.until("__brawl.net.peer?.open",25000))throw Error('room not created: '+(await summary(host)).status);
  const room=await host.js('return __brawl.net.room');
  await guest.js(`document.getElementById('room3d').value='${room}';document.getElementById('join3d').click()`);
  check('朋友能加入并开局',await guest.until("__brawl.net.role==='guest'&&__brawl.net.started",25000));
  await host.js('__brawl.world.intro=0');check('双方时钟都在走',await playing(host,guest));
  // Mark the match so that a silently restarted one cannot pass for a surviving one.
  await host.js('__brawl.world.fighters[1].hp=61;__brawl.world.fighters[0].hp=73');await sleep(300);const round=(await summary(host)).round;
  const same=async()=>{const [h,g]=await Promise.all([summary(host),summary(guest)]);return {ok:h.round===round&&g.round===round&&h.hp[0]<=73&&h.hp[1]<=61&&h.online&&g.online&&!h.select&&!g.select,h,g};};

  await host.js('__brawl.net.peer.disconnect()');await sleep(1200);
  let s=await same();check('房主与信令服务器断线，对局不受影响',s.ok&&await playing(host,guest),s.ok?'':JSON.stringify(s));
  check('房主自动重新登记房间码',await host.until('__brawl.net.peer&&!__brawl.net.peer.disconnected&&__brawl.net.peer.open',15000));

  if(!process.env.BASELINE)await guest.js('__brawl.net.peer.emit("error",Object.assign(new Error("Lost connection to server."),{type:"network"}))');
  else await guest.js('__brawl.net.peer?.emit("error",Object.assign(new Error("Lost connection to server."),{type:"network"}))');
  await sleep(400);s=await same();check('访客信令报错，对局不受影响',s.ok&&await playing(host,guest),s.ok?'':JSON.stringify(s.g));

  // Break the channel while signalling is unreachable for the guest too, so several redials fail before one succeeds.
  await guest.js(`window.RealPeer??=Peer;window.dials=0;window.Peer=function(){dials++;return new RealPeer(undefined,{host:'127.0.0.1',port:9,path:'/',secure:false,debug:0});};__brawl.net.conn?.close()`);
  const held=await host.until("__brawl.net.phase==='waiting'",12000),t0=await tick(host);await sleep(4500);
  check('直连断开时双方冻结对局',held&&(await tick(host))===t0&&(await guest.js("return __brawl.net.phase"))==='waiting',`重拨 ${await guest.js('return dials')} 次`);
  await guest.js('window.Peer=RealPeer');
  const back=await guest.until("__brawl.net.conn?.open&&__brawl.net.phase==='idle'",25000);
  s=await same();check('访客自动重连，回到同一局',back&&s.ok&&await playing(host,guest),s.ok?'':JSON.stringify(s));

  if(!process.env.BASELINE){
    const b=Date.now();await guest.js('window.stale=true');await guest.cdp('Page.reload');await guest.until('!window.stale',45000);await guest.until("window.__brawl?.renderer",45000);await light(guest);await guest.until('__brawl.net.started',15000);
    s=await same();check('访客刷新页面后自动回到同一局',s.ok&&await playing(host,guest),`${((Date.now()-b)/1000).toFixed(1)} 秒`+(s.ok?'':JSON.stringify(s)));
    // A zombie: the guest's page freezes without closing anything (a sleeping phone).
    const nap=guest.cdp('Runtime.evaluate',{expression:'{const e=Date.now()+11000;while(Date.now()<e);}'});
    check('访客页面假死，房主约 8 秒后冻结对局',await host.until("__brawl.net.phase==='waiting'",12500));await nap;
    await guest.until("__brawl.net.conn?.open&&__brawl.net.phase==='idle'",25000);s=await same();check('假死恢复后回到同一局',s.ok&&await playing(host,guest),s.ok?'':JSON.stringify(s));
    await guest.js("document.getElementById('leave3d').click()");
    check('访客主动退出，房主立刻回选人页、不傻等',await host.until("!document.getElementById('select').hidden&&__brawl.net.phase==='idle'&&!__brawl.world.online",4000));
    await sleep(500);await guest.js(`document.getElementById('room3d').value='${room}';document.getElementById('join3d').click()`);
    check('退出后可以用同一房间码再开一局',await guest.until("__brawl.net.started",25000)&&(await summary(host)).round>round);
    if(shots){   // slow under software rendering, so nothing is timed here
      await host.js('__brawl.world.intro=0');await guest.js('window.Peer=function(){return {on(){},destroy(){}}};__brawl.net.conn.close()');
      await host.until("__brawl.net.phase==='waiting'");await guest.shot('guest-waiting');await host.shot('host-waiting');
    }
  }
  check('没有未捕获的异常',!errors.length,errors.join(' | '));
}catch(e){console.error('ERROR',e.message);failed++;}
quit(failed?1:0);
