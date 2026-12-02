const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try {
  const errors=[],results=[];
  for(const width of [430,1280]){
   const page=await browser.newPage({viewport:{width,height:932}});page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.join(__dirname,'report.html')).href);
   const body=await page.locator('body').innerText();
   for(const value of ['13,391','3439','46.3%','35.9%','33.2%','一定责任','sg-0078','用词与题源交叉检查'])assert(body.includes(value),value);
   assert.equal(await page.locator('table').count(),10);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'viewport overflow');
   if(width===430)await page.screenshot({path:path.join(__dirname,'report-mobile.png')});
   results.push({width,passed:true});await page.close();
  }
  assert.deepEqual(errors,[]);const result={passed:true,viewports:results,errors};fs.writeFileSync(path.join(__dirname,'report-verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
