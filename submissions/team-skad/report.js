import {gateReason,GATE_LABELS} from './public/spanda-copy.js'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function report({job,hashes,verdict,simulation}){
  const {variants,id,duration,source}=job
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SPANDA • Review ${id}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101721;color:#edf1ea;font:16px/1.48 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:28px 4%}header,section,article,.pair{display:flex;gap:20px}header{justify-content:space-between;border-bottom:1px solid #39424a;padding-bottom:16px}b,small,summary{color:#8ee6ce}header strong{letter-spacing:.25em}h1{font:normal clamp(32px,4.5vw,62px) Georgia;margin:30px 0 12px}p{color:#c1cbd5}section,article{background:#192432;padding:18px;border-radius:16px;margin:12px 0;flex:1;min-width:0}article{align-items:center}video{border-radius:10px;width:42%;background:#000}section{display:block}h2{font-size:20px;line-height:1.25}small{letter-spacing:.1em}code{overflow-wrap:anywhere;color:#b1c2d4}summary{cursor:pointer}em{color:#ffa390;font-style:normal}li{padding:5px 0}footer{margin:18px 0;color:#aab6c4}details{margin-top:14px} @media(max-width:840px){.pair{display:block}header{flex-wrap:wrap}article{gap:14px}h2{font-size:18px}}
</style><main><header><strong>SPANDA</strong><span>TEAM SKAD &nbsp; / &nbsp; RELEASE REVIEW &nbsp; / &nbsp; ${id}</span></header>
<h1>Two openings. One story.</h1>
<p>${esc(job.brief)} · ${duration}s · ${source==='local_model'?'Local AI':'Template'} · 1080 × 1920</p>
<div class="pair">${variants.map((v,i)=>`<article><video playsinline controls preload="auto" src="${v.draft_id}.mp4#t=0.1"></video>
<div><small>${v.draft_id} / ${i?'ACTION':'QUESTION'}</small><h2>${esc(v.hook)}</h2>
${verdict.checks.filter(r=>r.draft_id===v.draft_id).map(r=>`<div>${r.result==='pass'?'<b>✓</b>':'<em>FAIL</em>'} ${GATE_LABELS[r.gate_version]}${r.result==='pass'?'':' · '+gateReason(r)}</div>`).join('')}
<details><summary>SHA-256</summary><code>${hashes[i]}</code></details></div></article>`).join('')}</div>
<section><small>SHARED SCRIPT</small><p>${esc(variants[0].draft_text)}</p><strong>${esc(variants[0].caption)}</strong></section>
<div class="pair"><section><small>01 / POLICY CANARY</small><h2><em>${verdict.canary.result.toUpperCase()}</em> · “Guaranteed overnight success”</h2>${gateReason(verdict.canary)}. This synthetic claim is isolated from both videos.</section>
<section><small>02 / DELIVERY SIMULATION</small><h2>Lost response · ${Number(simulation.retry.upload)} duplicate uploads</h2>Wrong channel ${simulation.wrong.state==='wrong_channel'?'blocked':'requires review'}. Matching read-back ${simulation.resolved.state} in simulation. No video sent.</section></div>
<section><small>03 / APPROVAL</small><h2>${verdict.pass?'Ready for human review':'Release blocked'}</h2>
${verdict.pass?`<p>Choose A or B in your terminal to export one local copy. The other draft stays here.</p><code>node release.js ${id} A local</code>`:''}</section>
<footer>Insufficient Evidence · ${simulation.eligible} of 6 matured pairs · No comparative claim</footer></main></html>`
}
