import {resilientFetch} from "./resilience.ts"
// Runs under Deno with no inherited credentials. Each request has its own capability ID.
const send = (frame) => {
  const bytes=new TextEncoder().encode(JSON.stringify(frame)+"\n")
  for(let i=0;i<bytes.length;) i+=Deno.stdout.writeSync(bytes.subarray(i))
}
console.log=console.info=console.debug=console.error
let plugin
const handlers=[], registrations=[], replies=new Map(), streams=new Map()
const register=(kind,...args)=>{
  const handler=args.pop()
  if(typeof handler!=="function")throw Error("Invalid handler")
  registrations.push([kind,...args,handlers.push(handler)-1])
}
function scopeFor({token,identity}){
  const scope={...identity}
  for(const [group,methods] of Object.entries({
    permissions:["has"],db:["list","create","update","delete"],storage:["get","put","delete"],
    tools:["list","call"],jobs:["enqueue"],events:["emit","publish"],audit:["record"],notifications:["send"],services:["call","available"]
  })){
    scope[group]={}
    for(const method of methods)scope[group][method]=async(...args)=>{
      const key=crypto.randomUUID(), result=Promise.withResolvers()
      if(group==="storage"&&method==="put")args[1]=Array.from(args[1])
      replies.set(key,result)
      send({token,key,group,method,args})
      const value=await result.promise
      return group==="storage"&&method==="get"&&value!==null?new Uint8Array(value):value
    }
  }
  return scope
}
async function handle(frame){
  const {kind,token,body,index}=frame
  if(kind==="setup"){
    plugin=(await import("data:text/javascript;base64,"+body.source)).default
    if(plugin.id!==body.id)throw Error("Wrong ID")
    await plugin.setup({
      http:{fetch:resilientFetch()},
      env:Object.freeze(body.env),
      logger:Object.fromEntries(["info","warn","error"].map(level=>[level,(...args)=>send({level,args})])),
      route:(method,path,{action,handler})=>register("route",method,path,action,handler),
      services:{provide:(...args)=>register("service",...args)},
      events:{on:(...args)=>register("event",...args)},
      jobs:{register:(...args)=>register("job",...args)},
      tools:{register:(...args)=>register("tool",...args)},
      schedule:(...args)=>register("schedule",...args)
    })
    return registrations
  }
  if(kind==="start"||kind==="stop")return plugin[kind]?.()
  if(kind==="read"||kind==="cancel"){
    const reader=streams.get(body)
    if(!reader)return null
    if(kind==="cancel"){streams.delete(body);await reader.cancel();return null}
    const {done,value}=await reader.read()
    if(done){streams.delete(body);return null}
    return Array.from(value)
  }
  if(kind==="schedule")return handlers[index]()
  const scope=scopeFor(frame)
  if(kind!=="route")return handlers[index](scope,body)
  const response=await handlers[index](scope,new Request(body.url,{method:body.method,headers:body.headers,body:body.bytes?new Uint8Array(body.bytes):undefined}))
  if(response.body)streams.set(token,response.body.getReader())
  return {status:response.status,type:response.headers.get("content-type"),stream:!!response.body}
}
let buffer=""
for await(const chunk of Deno.stdin.readable.pipeThrough(new TextDecoderStream())){
  buffer+=chunk
  let i
  while((i=buffer.indexOf("\n"))>=0){
    const frame=JSON.parse(buffer.slice(0,i))
    buffer=buffer.slice(i+1)
    if(frame.key){
      const reply=replies.get(frame.key)
      replies.delete(frame.key)
      if(frame.error)reply?.reject(Error("Capability rejected"))
      else reply?.resolve(frame.value)
    }else{
      handle(frame).then(value=>send({token:frame.token,value})).catch(()=>send({token:frame.token,error:true}))
    }
  }
}
