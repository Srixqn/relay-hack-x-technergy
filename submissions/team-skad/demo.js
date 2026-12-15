import {mkdir,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {writeScript,durationFromBrief} from './src/api/scripts.js'
import {contentPolicyGate} from './src/gates/content-policy.js'
import {renderVideo,probeVideo} from './src/render/index.js'
import {pack,judge,landscape,digest,rehearsal} from './studio.js'
import {report} from './report.js'

const brief=process.argv.slice(2).join(' ').trim() || 'A 15-second Short about late-night doubts and showing up tomorrow'
if(contentPolicyGate(brief,pack.banned_claims)) throw Error('Brief blocked by content policy. Remove the prohibited claim.')
const duration=durationFromBrief(brief)
const copy=await writeScript({brief,pack,duration})
const id=randomUUID().slice(0,12)
const dir='runs/'+id
await mkdir(dir,{recursive:true})
const photo=landscape(brief)
const variants=['question','action'].map((arm,i)=>({
  draft_id:'AB'[i],hook_arm:arm,hook:copy[arm],draft_text:copy.script,caption:copy.caption
}))
const job={id,brief,duration,source:copy.source,variants}
console.log('Rendering two '+duration+'s cuts using '+copy.source+' copy. Run '+id)
const media=await Promise.all(variants.map(async variant=>{
  const output=dir+'/'+variant.draft_id+'.mp4'
  await renderVideo({photo,variant,duration,output})
  return {sha256:await digest(output),probe:await probeVideo(output)}
}))
const verdict=judge(job,media.map(m=>m.probe))
const result={job,hashes:media.map(m=>m.sha256),verdict,simulation:rehearsal()}
await writeFile(dir+'/review.json',JSON.stringify(result,null,2))
await writeFile(dir+'/index.html',report(result))
console.log('Checks passed:',verdict.checks.filter(r=>r.result==='pass').length+'/8','| Canary:',verdict.canary.result,'(expected fail)')
console.log('Review both videos in '+dir+'/index.html')
if(!verdict.pass) process.exitCode=1
else console.log('After review, approve one cut with node release.js '+id+' A local')
