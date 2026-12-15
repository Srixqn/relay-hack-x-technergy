import test from 'node:test'
import assert from 'node:assert/strict'
import {judge,pack,rehearsal,landscape} from '../studio.js'
import {verifyYouTubeVideo} from '../src/publish/readback.js'
import {durationFromBrief,templateScript,checkModelScript} from '../src/api/scripts.js'
import {speechCues} from '../src/render/ass.js'
import {publishVideo} from '../src/publish/youtube.js'
import {fileURLToPath} from 'node:url'

const brief='30-second Short on late-night doubts'
const copy=templateScript(brief,pack)
const job={brief,id:'night',duration:30,variants:['question','action'].map((k,i)=>({
  draft_id:'AB'[i],hook_arm:k,hook:copy[k],draft_text:copy.script,caption:copy.caption
}))}
const probe={format:{format_name:'mp4',duration:'30'},streams:[{codec_type:'video',codec_name:'h264',
  width:1080,height:1920,duration:'30',pix_fmt:'yuv420p'}]}
const check=j=>judge(j,[probe,probe])
test('eight real gates and the deliberately rejected control must agree',()=>{
  const result=check(job)
  assert.equal(result.pass,true)
  assert.equal(result.checks.length,8)
  assert.equal(result.canary.reason_code,'banned_claim')
  assert.equal(check({...job,brief:'Guaranteed overnight success'}).pass,false)
  assert.equal(judge(job,[probe,{}]).pass,false)
})
test('one changed word outside the hook blocks both cuts',()=>{
  const edited=structuredClone(job)
  edited.variants[1].draft_text+=' Tomorrow.'
  assert.equal(check(edited).pass,false)
  assert.equal(check(edited).checks.filter(c=>c.reason_code==='non_hook_change').length,2)
})
test('timing fits the request and both backgrounds are reproducible',()=>{
  assert.deepEqual([brief,'focus','5s video','60 second video'].map(durationFromBrief),[30,15,10,30])
  const cues=speechCues(job.variants[0],30)
  assert.equal(cues.length,6)
  assert.equal(cues.at(-1).end,30)
  cues.slice(1).forEach((c,i)=>assert.equal(c.start,cues[i].end))
  assert.deepEqual(landscape(brief),landscape(brief))
})
test('unsafe model output never passes the copy validator',()=>{
  const model={question_hook:copy.question,action_hook:copy.action,script:copy.script}
  assert.equal(checkModelScript(model,{brief,pack}),null)
  assert.equal(checkModelScript({...model,script:'Try this. Guaranteed overnight success. Start today.'},{brief,pack}),'banned_claim')
})
test('lost response does not cause a second simulated upload',()=>{
  const r=rehearsal()
  assert.equal(r.retry.upload,false)
  assert.equal(r.wrong.state,'wrong_channel')
  assert.equal(r.eligible,0)
})
test('resumable transport recovers a dropped acknowledgement with no second send',async()=>{
  let starts=0,sends=0,ledger={}
  const client={loadLedger:async()=>structuredClone(ledger),saveLedger:async l=>{ledger=structuredClone(l)},
    startUpload:async()=>{starts++;return 'session'},uploadChunk:async()=>{sends++;throw Error('dropped')},
    querySession:async()=>({complete:true,video:{id:'demo'}})}
  const request={client,filePath:fileURLToPath(import.meta.url),metadata:{snippet:{title:'Sample'}},idempotencyKey:'same'}
  await assert.rejects(publishVideo(request),/dropped/)
  assert.equal((await publishVideo(request)).video.id,'demo')
  assert.equal((await publishVideo(request)).reused,true)
  assert.deepEqual([starts,sends],[1,1])
})
test('a YouTube ID alone cannot prove private delivery',async()=>{
  const video={id:'demo',snippet:{channelId:'wrong'},processingDetails:{processingStatus:'succeeded'},
    status:{privacyStatus:'private',uploadStatus:'processed'}}
  const verify=()=>verifyYouTubeVideo({client:{apiRequest:async()=>({items:[video]})},videoId:'demo',
    expectedChannelId:'mine',expectedPrivacy:'private',attempts:1})
  assert.equal((await verify()).verified_live,false)
  video.snippet.channelId='mine'
  assert.equal((await verify()).verified_live,true)
  video.status.privacyStatus='public'
  assert.equal((await verify()).verified_live,false)
})
