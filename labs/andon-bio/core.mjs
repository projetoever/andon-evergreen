export function createMockProvider(){
 let connected=true;
 return {
  kind:"mock", get connected(){return connected}, setConnected(value){connected=Boolean(value)},
  capture(scenario){if(!connected||scenario==="disconnect")return {status:"disconnected"};if(scenario==="timeout")return {status:"timeout"};if(scenario==="poor")return {status:"poor_quality"};if(scenario==="spoof")return {status:"liveness_failed"};if(!["sample-a","sample-b","unknown"].includes(scenario))return {status:"invalid_sample"};return {status:"captured",sample:scenario}},
  verify(capture,credential){return capture.status==="captured"&&capture.sample===credential},
  identify(capture,candidates){return candidates.filter(c=>this.verify(capture,c.sample)).map(c=>c.id)}
 };
}

export function createLab({mode,provider,clock=Date.now,uuid=()=>globalThis.crypto.randomUUID()}){
 if(mode!=="isolated-lab"||provider?.kind!=="mock")throw Error("lab_only");
 const users=[{id:"lab-a",name:"Técnico A (fictício)",active:true,hub:true,andon:true,sample:null},{id:"lab-b",name:"Técnico B (fictício)",active:true,hub:false,andon:true,sample:null}];
 const station="lab-m37",call="lab-call-001",pending=new Map(),events=[],active=new Set();let hub=null,enabled=true,authorized=true;
 const log=(action,result,actor=null)=>{events.unshift({at:new Date(clock()).toISOString(),action,result,actor});if(events.length>100)events.pop();};
 const reject=(action,result)=>{log(action,result);return {ok:false,result}};
 const lookup=id=>users.find(u=>u.id===id);
 const scope=(action,stationId,callId)=>stationId===station&&(["hub.login","enroll"].includes(action)?callId===null:["andon.start","andon.end"].includes(action)&&callId===call);
 function issue({action,stationId=station,callId=null,userId=null}){
  if(!enabled||!authorized||!scope(action,stationId,callId))return reject(action,"policy_denied");
  if(["enroll","hub.login"].includes(action)&&!lookup(userId)?.active)return reject(action,"identity_denied");
  for(const [key,value] of pending)if(clock()>=value.expires)pending.delete(key);
  if(pending.size>=20)return reject(action,"too_many_pending");
  const id=uuid();pending.set(id,{action,stationId,callId,userId,expires:clock()+30000});log(action,"challenge_issued");return {ok:true,id};
 }
 function complete({id,action,stationId=station,callId=null,scenario}){
  const request=pending.get(id);if(!request)return reject(action,"challenge_invalid");
  pending.delete(id);
  if(clock()>=request.expires)return reject(action,"challenge_expired");
  if(request.action!==action||request.stationId!==stationId||request.callId!==callId||!enabled||!authorized||!scope(action,stationId,callId))return reject(action,"policy_denied");
  const captured=provider.capture(scenario);
  if(captured.status!=="captured")return reject(action,captured.status);
  if(action==="enroll"){
   const u=lookup(request.userId);if(!u?.active||captured.sample==="unknown"||users.some(x=>x.id!==u.id&&x.sample===captured.sample))return reject(action,"enrollment_denied");
   u.sample=captured.sample;log(action,"enrolled",u.id);return {ok:true,result:"enrolled",actor:u.id};
  }
  const eligible=users.filter(u=>u.active&&u.sample&&(action==="hub.login"?u.hub:u.andon));
  const ids=provider.identify(captured,eligible.filter(u=>!request.userId||u.id===request.userId));
  if(ids.length!==1)return reject(action,"not_recognized");
  const actor=ids[0];
  if(action==="hub.login")hub=actor;
  if(action==="andon.start"){if(active.has(actor))return reject(action,"already_attending");active.add(actor);}
  if(action==="andon.end"){if(!active.has(actor))return reject(action,"not_attending");if(active.size===1)return reject(action,"last_maintainer_guard");active.delete(actor);}
  log(action,"accepted",actor);return {ok:true,result:"accepted",actor};
 }
 return {issue,complete,setEnabled(value){enabled=Boolean(value);pending.clear();if(!enabled)hub=null;log("policy",enabled?"enabled":"disabled")},setAuthorized(value){authorized=Boolean(value);pending.clear();if(!authorized)hub=null;log("station",authorized?"authorized":"blocked")},revoke(id){const u=lookup(id);if(!u)return false;u.sample=null;pending.clear();if(hub===id)hub=null;log("revoke","revoked",id);return true},snapshot(){return {mode:"SIMULATION_ONLY",station,call,enabled,authorized,connected:provider.connected,hub,active:[...active],users:users.map(({sample,...u})=>({...u,enrolled:sample!==null})),events:events.map(e=>({...e}))}}};
}
