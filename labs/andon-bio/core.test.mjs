import {test} from "node:test";
import assert from "node:assert/strict";
import {createMockProvider,createLab} from "./core.mjs";
function runChecks(){
 const results=[];
 const check=(name,fn)=>{try{if(!fn())throw Error("assertion");results.push({name,ok:true})}catch(e){results.push({name,ok:false,error:String(e)})}};
 const setup=()=>{let now=1000,n=0;const p=createMockProvider(),l=createLab({mode:"isolated-lab",provider:p,clock:()=>now,uuid:()=>String(++n)});const run=(action,scenario,userId=null)=>{const callId=action.startsWith("andon.")?"lab-call-001":null;const r=l.issue({action,callId,userId});return r.ok?l.complete({id:r.id,action,callId,scenario}):r};return {p,l,run,tick:()=>now+=31000}};
 check("production guard",()=>{try{createLab({mode:"production",provider:createMockProvider()});return false}catch(e){return e.message==="lab_only"}});
 check("enroll and hub 1:1",()=>{const {run,l}=setup();return run("enroll","sample-a","lab-a").ok&&run("hub.login","sample-a","lab-a").ok&&l.snapshot().hub==="lab-a"});
 check("wrong sample",()=>{const {run}=setup();run("enroll","sample-a","lab-a");return run("hub.login","sample-b","lab-a").result==="not_recognized"});
 check("hub ACL",()=>{const {run}=setup();run("enroll","sample-b","lab-b");return run("hub.login","sample-b","lab-b").result==="not_recognized"});
 check("operational 1:N without hub",()=>{const {run,l}=setup();run("enroll","sample-b","lab-b");return run("andon.start","sample-b").ok&&l.snapshot().hub===null&&l.snapshot().active[0]==="lab-b"});
 check("duplicate attendance",()=>{const {run}=setup();run("enroll","sample-a","lab-a");run("andon.start","sample-a");return run("andon.start","sample-a").result==="already_attending"});
 check("last maintainer guard",()=>{const {run}=setup();run("enroll","sample-a","lab-a");run("andon.start","sample-a");return run("andon.end","sample-a").result==="last_maintainer_guard"});
 check("individual exit",()=>{const {run,l}=setup();run("enroll","sample-a","lab-a");run("enroll","sample-b","lab-b");run("andon.start","sample-a");run("andon.start","sample-b");return run("andon.end","sample-a").ok&&l.snapshot().active.join()==="lab-b"});
 check("challenge replay",()=>{const {l}=setup();const {id}=l.issue({action:"enroll",userId:"lab-a"});const q={id,action:"enroll",scenario:"sample-a"};return l.complete(q).ok&&l.complete(q).result==="challenge_invalid"});
 check("challenge expiry",()=>{const {l,tick}=setup();const {id}=l.issue({action:"enroll",userId:"lab-a"});tick();return l.complete({id,action:"enroll",scenario:"sample-a"}).result==="challenge_expired"});
 check("wrong scope",()=>{const {l}=setup();const {id}=l.issue({action:"enroll",userId:"lab-a"});return l.complete({id,action:"enroll",stationId:"other",scenario:"sample-a"}).result==="policy_denied"});
 check("wrong action",()=>{const {l}=setup();const {id}=l.issue({action:"enroll",userId:"lab-a"});return l.complete({id,action:"hub.login",scenario:"sample-a"}).result==="policy_denied"});
 check("revocation",()=>{const {run,l}=setup();run("enroll","sample-a","lab-a");l.revoke("lab-a");return run("andon.start","sample-a").result==="not_recognized"});
 check("disabled flag",()=>{const {run,l}=setup();l.setEnabled(false);return run("enroll","sample-a","lab-a").result==="policy_denied"});
 check("blocked station",()=>{const {run,l}=setup();l.setAuthorized(false);return run("enroll","sample-a","lab-a").result==="policy_denied"});
 check("disconnect reconnect",()=>{const {run,p}=setup();p.setConnected(false);const r=run("enroll","sample-a","lab-a");p.setConnected(true);return r.result==="disconnected"&&run("enroll","sample-a","lab-a").ok});
 check("capture failures",()=>{const {run}=setup();return [["poor","poor_quality"],["spoof","liveness_failed"],["timeout","timeout"],["unknown","enrollment_denied"]].every(([s,r])=>run("enroll",s,"lab-a").result===r)});
 check("duplicate enrollment",()=>{const {run}=setup();run("enroll","sample-a","lab-a");return run("enroll","sample-a","lab-b").result==="enrollment_denied"});
 check("audit excludes sample",()=>{const {run,l}=setup();run("enroll","sample-a","lab-a");return !JSON.stringify(l.snapshot()).includes("sample-a")});
 return results;
}
for(const r of runChecks()) test(r.name,()=>assert.equal(r.ok,true,r.error));
