// Optional: npm install --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server.js';
import { response } from './helpers.js';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-browser-'));
const app = createApp({ env: { DATA_FILE: path.join(dir, 'world.json'), GEMINI_API_KEY: 'browser-test-only-secret' },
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
    if(width===320) assert.equal(await page.locator('#aiStatus').textContent(),'Not verified');
    await app.ai.verify();
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('aiStatus').textContent==='Connected');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width);
    const before=await page.locator('#zoomLevel').textContent();
    await page.locator('#zoomIn').click();
    assert.notEqual(await page.locator('#zoomLevel').textContent(),before);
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
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'new controls fit '+width);
    assert.deepEqual(errors,[],'no browser exceptions');
    assert.equal((await page.content()).includes('browser-test-only-secret'),false);
    console.log(`PASS ${width}px: layout, zoom, chats, direct commands, custom gifts, peer conversations, history, safe output`);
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
