const {chromium} = require('playwright')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')

const temp = fs.mkdtempSync(path.join(os.tmpdir(),'cortex-test-'))
let server, browser
async function start() {
  server = spawn('python3',['server.py','--db',path.join(temp,'test.sqlite'),'--port','0'],{stdio:['ignore','pipe','inherit']})
  return Promise.race([once(server.stdout,'data').then(([chunk])=>chunk.toString().trim()),
    once(server,'exit').then(()=>{throw Error('Server exited')})])
}
async function run() {
  let url = await start()
  browser = await chromium.launch({channel:'chrome'})
  for(const width of [1280,390]) {
    const page = await browser.newPage({viewport:{width,height:840}})
    page.setDefaultTimeout(4000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const click = selector=>page.locator(selector).click()
    const fill = (name,value)=>page.locator('[name='+name+']').fill(value)
    const check = async (selector,text)=> {
      await page.locator(selector).filter({hasText:text}).first().waitFor()
    }
    const save = async (choice,reason)=>{
      await fill('choice',choice)
      await fill('reason',reason)
      await click('#submit')
      await check('.card h3',choice)
    }
    const ask = async (question,expected)=>{
      await fill('question',question)
      await click('#ask button')
      await check('.assistant',expected)
    }
    const next = async ()=>{
      await click('#newchat')
      await page.locator('.empty').waitFor()
    }
    await page.goto(url)
    await click(width===1280?'#create':'#add')
    await fill('name','Experiment '+width)
    await click('#submit')
    await check('#title','Experiment '+width)
    await click('#record')
    await fill('topic','Method')
    await save('BM25','Needs no training')
    await next()
    await click('text=Revise')
    await save('Hybrid','Improved recall on validation')
    await next()
    server.kill()
    await once(server,'exit')
    url = await start()
    await page.goto(url)
    await ask('Which method are we using now?', 'Current choice: Hybrid')
    assert(!(await page.locator('.assistant').innerText()).includes('BM25'))
    await next()
    await ask('Why did we stop using BM25?', 'BM25 → Hybrid')
    await check('.assistant','Improved recall on validation')
    await next()
    await click('#record')
    await fill('topic','Venue')
    await save('Room 12','Available')
    await ask('Which dataset?', 'No matching')
    await ask('Which method are we using now?', 'Current choice: Hybrid')
    await ask('History of Method?', 'BM25 → Hybrid')
    await page.locator('.assistant button').last().click()
    await check('.user','Needs no training')
    await page.locator('.card').filter({hasText:'Method'}).locator('summary').click()
    await page.locator('details[open] button').first().click()
    await check('.user','Revision')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.locator('.card').filter({hasText:'Method'}).getByText('Archive',{exact:true}).click()
    await click('#submit')
    await check('.card','Archived')
    await next()
    await ask('Which method are we using now?', 'No matching')
    if (width===390) {
      await page.selectOption('#projects',{label:'Experiment 1280'})
      await check('#title','Experiment 1280')
      await page.selectOption('#projects',{label:'Experiment 390'})
      await check('#title','Experiment 390')
    }
    assert.deepEqual(errors,[])
    console.log('Passed five sessions, restart, source navigation and archive at width',width)
    await page.close()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  if (server && server.exitCode===null) server.kill()
  if (browser) await browser.close()
  fs.rmSync(temp,{recursive:true,force:true})
})
