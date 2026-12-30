import assert from "node:assert/strict"
import {readdirSync,readFileSync,existsSync} from "node:fs"
const root=new URL("./dist/",import.meta.url)
const files=readdirSync(root,{recursive:true}).filter(file=>file.endsWith("index.html"))
const paths=new Set(files.map(file=>"/"+file.slice(0,-10)))
assert(paths.has("/")&&paths.has("/en/"))
for(const path of paths){
  const en=path.startsWith("/en/")
  const counterpart=en?path.slice(3):"/en"+path
  assert(paths.has(counterpart),"Translation missing for "+path)
  const html=readFileSync(new URL("."+path+"index.html",root),"utf8")
  assert.equal(html.match(/<h1[ >]/g)?.length,1,path)
  assert(html.includes('lang="'+(en?"en":"id")+'"'),path)
  for(const [,href] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)){
    const url=new URL(href,"https://docs.test"+path)
    if(url.hostname!=="docs.test")continue
    assert(paths.has(url.pathname),path+" → "+href)
    if(url.hash&&url.pathname===path)assert(html.includes('id="'+decodeURIComponent(url.hash.slice(1))+'"'),path+" → "+href)
  }
}
assert(existsSync(new URL("pagefind/pagefind.js",root)),"Search index missing")
console.log("Checked "+paths.size+" pages, translations, internal links and search assets")
