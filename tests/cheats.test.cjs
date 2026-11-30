const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Quiz uses official join pages and opens them in the current tab',()=>{
 const html=fs.readFileSync(require.resolve('../cheats.html'),'utf8');
 const links=Array.from(html.matchAll(/<a href="([^"]+)" target="_top" rel="noreferrer">/g),match=>match[1]);
 assert.deepEqual(links,['https://www.gimkit.com/join','https://kahoot.it/','https://play.blooket.com/']);
 assert.doesNotMatch(html,/<iframe|t9os\.space|target="_blank"/i);
});
