// Optional: npm install --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server.js';
import { response } from './helpers.js';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-browser-'));
const app = createApp({ env: { DATA_FILE: path.join(dir, 'world.json'), GEMINI_API_KEY: 'browser-test-only-secret', LOCAL_AUTONOMY:'false' },
  fetchImpl: async (_, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    if (prompt.includes('"ok":true')) return response({ ok:true });
    if (prompt.includes('Translate an observer')) return response({operations:[
      {type:'gift',category:'resource',name:'wood',quantity:25},
      {type:'move',x:12,y:12}
    ]});
    const name = prompt.match(/You are (\w+),/)?.[1] || 'Agent';
    await new Promise(resolve => setTimeout(resolve, name === 'Sage' ? 30 : 900));
    return response({ reply: `${name} remembers the river 🌊. <script>untrusted</script>` });
  }
});
// A real, unbuilt proposal exposes the imported trial-progress UI without
// background gathering changing the exact inventory assertions below.
app.act(app.state.agents[0],{action:'invent',name:'Bound-frame roof',principle:'Bind a frame with fiber',category:'structure',purpose:'shelter',materials:['wood','wood','fiber']});
app.state.agents[0].workPlan=null;
app.state.inventions[0].trials.push({at:Date.now(),success:true,observation:'Assembly held'},{at:Date.now(),success:false,observation:'Joint slipped'});
let browser;
try {
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  browser = await chromium.launch({ headless:true, ...(process.env.CHROMIUM_PATH ? { executablePath:process.env.CHROMIUM_PATH } : {}) });
  fs.mkdirSync('test-results',{recursive:true});
  for (const width of [320,360,412,1280]) {
    const context = await browser.newContext({ viewport:{width,height:850}, isMobile:width<800, hasTouch:width<800, deviceScaleFactor:1 });
    const page = await context.newPage();
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base);
    await page.locator('#agents .agent').first().waitFor();
    assert.equal(await page.locator('#agents .agent').count(),5);
    assert.ok((await page.locator('.agent-meta').first().textContent()).includes('Adult'));
    assert.equal(await page.locator('.agent-activity').count(),5);
    assert.equal(await page.locator('#inventions [role=progressbar]').first().getAttribute('aria-valuenow'),'1');
    assert.ok((await page.locator('#inventions').textContent()).includes('1/2 successful trials'));
    await page.waitForFunction(()=>/Day \d+ · next day in \d+s/.test(document.getElementById('dayProgress').textContent));
    if(width===320) assert.equal(await page.locator('#aiStatus').textContent(),'Not verified');
    await app.ai.verify();
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('aiStatus').textContent==='Connected');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width);
    const before=await page.locator('#zoomLevel').textContent();
    await page.locator('#zoomIn').click();
    assert.notEqual(await page.locator('#zoomLevel').textContent(),before);
    await page.locator('#zoomIn').click();
    const detailImage=await page.locator('#mapCanvas').screenshot({path:`test-results/map-detail-${width}.png`});
    if(width===320&&process.env.EXPORT_MAP_PREVIEW==='true')console.log('MAP_PREVIEW_BASE64='+detailImage.toString('base64'));
    await page.locator('#overview').click();
    assert.ok(parseInt(await page.locator('#zoomLevel').textContent())<10);
    await page.locator('#focusAgents').click();
    if(width===360) {
      const box=await page.locator('#mapCanvas').boundingBox();
      const client=await context.newCDPSession(page);
      const touch=(type,d)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
        {x:box.x+box.width/2-d,y:box.y+box.height/2,id:1},
        {x:box.x+box.width/2+d,y:box.y+box.height/2,id:2}
      ]});
      await touch('touchStart',35);await touch('touchMove',65);await touch('touchEnd',0);
      assert.ok(parseInt(await page.locator('#zoomLevel').textContent())>100,'pinch zoom works');
      await page.locator('#focusAgents').click();
    }
    await page.locator('#message').fill('Hello, how are you?');
    await page.locator('#sendBtn').click();
    await page.waitForFunction(()=>document.getElementById('chatHistory').textContent.includes('Ari remembers'));
    assert.equal(await page.locator('#chatHistory script').count(),0,'provider text is escaped');
    await page.locator('#everyoneBtn').click();
    await page.locator('#message').fill('Hello everyone');
    await page.locator('#sendBtn').click();
    await page.waitForFunction(()=>document.getElementById('chatHistory').textContent.includes('Sage remembers'));
    assert.ok(await page.locator('#sendBtn').isDisabled(),'first streamed reply appears before the group completes');
    await page.waitForFunction(()=>document.getElementById('chatStatus').textContent==='5 people replied.');
    assert.equal(await page.locator('#chatHistory .message').count(),6);
    await page.reload();
    await page.locator('#everyoneBtn').click();
    await page.waitForFunction(()=>document.querySelectorAll('#chatHistory .message').length===6);
    await page.locator('#worldMap').screenshot({path:`test-results/map-${width}.png`});
    await page.locator('#worldCommand').fill('Give everyone 25 wood and move them to (12,12)');
    await page.locator('#commandBtn').click();
    await page.waitForFunction(()=>document.getElementById('influenceStatus').textContent.includes('25 wood'));
    assert.equal(app.state.agents[0].inventory.wood,25*(1+[320,360,412,1280].indexOf(width)));
    await page.locator('#influencePanel details').first().locator('summary').click();
    await page.locator('#giftName').fill('Bread <script>gift</script>');
    await page.locator('#giftCategory').selectOption('food');
    await page.locator('#giftQuantity').fill('2');
    await page.locator('#giftBtn').click();
    await page.waitForFunction(()=>document.getElementById('influenceStatus').textContent.includes('2 Bread'));
    assert.equal(await page.locator('#agents script').count(),0);
    await page.locator('#peerPanel details summary').click();
    await page.locator('#peerFrom').selectOption({label:'Ari'});
    await page.locator('#peerTo').selectOption({label:'Morgan'});
    await page.locator('#peerTopic').fill('Where should we explore?');
    await page.locator('#peerStartBtn').click();
    await page.waitForFunction(()=>document.querySelectorAll('#peerHistory .message').length>=2);
    await page.waitForFunction(()=>!document.getElementById('peerHistory').textContent.includes('Waiting for a reply'));
    assert.ok((await page.locator('#peerHistory').textContent()).includes('Morgan'));
    assert.equal(await page.locator('#peerHistory script').count(),0);
    await page.locator('#peerFilter').selectOption({label:'Sage'});
    assert.equal(await page.locator('#peerHistory .message').count(),0);
    await page.locator('#peerFilter').selectOption('all');
    await page.locator('#peerHistoryBtn').click();
    await page.waitForFunction(()=>document.getElementById('peerHistoryBtn').textContent==='Full history loaded');
    await page.reload();
    await page.waitForFunction(()=>document.querySelectorAll('#peerHistory .message').length>=2);
    await page.locator('#influencePanel details').first().locator('summary').click();
    await page.locator('#giftAction').selectOption('take');
    await page.locator('#giftName').fill('Bread <script>gift</script>');
    await page.locator('#giftCategory').selectOption('food');
    await page.locator('#takeAll').check();
    await page.locator('#giftBtn').click();
    await page.waitForFunction(()=>document.getElementById('influenceStatus').textContent.includes('taken away'));
    const bread=app.state.giftCatalog.find(g=>g.name==='Bread <script>gift</script>');
    assert.equal(app.state.agents[0].inventory[bread.id],0);
    await page.locator('#influencePanel details').nth(1).locator('summary').click();
    await page.locator('#influenceTarget').selectOption({label:'Ari'});
    await page.locator('#godPower').selectOption('health');
    await page.locator('#godValue').fill('63');
    await page.locator('#godBtn').click();
    await page.waitForFunction(()=>document.getElementById('influenceStatus').textContent.includes('health was set to 63'));
    assert.equal(Math.round(app.state.agents[0].health),63);
    await page.locator('#godPower').selectOption('war');
    await page.locator('#godOther').selectOption({label:'Morgan'});
    await page.locator('#godBtn').click();
    await page.waitForFunction(()=>document.getElementById('wars').textContent.includes('active'));
    assert.ok(app.state.agents[0].divineOrder);
    await page.locator('#influenceTarget').selectOption('all');
    await page.locator('#godPower').selectOption('peace');
    await page.locator('#godBtn').click();
    await page.waitForFunction(()=>document.getElementById('wars').textContent.includes('Divine peace is enforced'));
    assert.equal(app.state.agents[0].divineOrder,null);
    const agentView=await (await page.request.get(base+'/api/agent-view?agentId='+app.state.agents[0].id)).json();
    assert.doesNotMatch(JSON.stringify(agentView),/observer|divine|fingerprint|requestId|initiatedBy|invulnerable/i,'character view excludes the control dashboard');
    assert.ok((await page.locator('#influencePanel').textContent()).includes('Always secret'));
    await page.locator('#saveBtn').click();
    await page.waitForFunction(()=>document.getElementById('saveStatus').textContent.startsWith('Saved '));
    const downloaded=page.waitForEvent('download');
    await page.locator('#exportBtn').click();
    const download=await downloaded;
    const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(backup.format,'earth-zero-save-v1');
    assert.equal(JSON.stringify(backup).includes('browser-test-only-secret'),false);
    const savedWood=backup.world.agents[0].inventory.wood;
    app.state.agents[0].inventory.wood+=999;
    page.once('dialog',dialog=>dialog.dismiss());
    await page.locator('#importFile').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    assert.equal(app.state.agents[0].inventory.wood,savedWood+999,'cancelled restore leaves the world intact');
    assert.equal(await page.locator('#importFile').inputValue(),'','same backup can be selected again after cancelling');
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#importFile').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await page.waitForFunction(()=>document.getElementById('saveStatus').textContent.startsWith('Backup restored'));
    assert.equal(app.state.agents[0].inventory.wood,savedWood);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'new controls fit '+width);
    assert.deepEqual(errors,[],'no browser exceptions');
    assert.equal((await page.content()).includes('browser-test-only-secret'),false);
    console.log(`PASS ${width}px: layout, chats, gifts/removal, health, war/peace, peer speech, save/download/restore, safe output`);
    // Each viewport starts with a clean group display; previous state is tested above.
    app.state.groupConversations=[];
    app.state.agentConversations=[];
    await context.close();
  }
} finally {
  await browser?.close();
  await app.stop();
  fs.rmSync(dir,{recursive:true,force:true});
}
