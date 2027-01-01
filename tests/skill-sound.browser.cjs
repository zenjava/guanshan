// Run from the repository root. This exercises native Web Audio, offline and
// without changing system volume. No game build or external sound is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {buildSync} = require('esbuild');
const {chromium} = require('playwright-core');

async function main() {
  const content = buildSync({
    stdin: {resolveDir:process.cwd(), contents:`
      export {createSkillSound} from './src/app/audio/skill-sound.js';
      export {createMixer} from './src/engine/platform/browser/audio-mixer.js';
      export {forms, divineWeapons} from './src/features/equipment/domain/forms.js';
      export {contactCue, formCue} from './src/features/equipment/application/form-cues.js';
      export {ALL_SKILLS, BREEZE_PALM, spellPulses} from './src/features/skills/storage/sky-skills.js';
    `},
    write:false, bundle:true, globalName:'gameAudio',
  }).outputFiles[0].text;
  const files = Object.fromEntries(['boots','knife','bow','wind','water','rain','thunder'].map(key =>
    [key, fs.readFileSync('assets/sound/' + key + '.mp3').toString('base64')]));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.context().setOffline(true);
    await page.addScriptTag({content});
    const results = await page.evaluate(async recordings => {
      const {createSkillSound,createMixer,forms,divineWeapons,contactCue,formCue,ALL_SKILLS,
        BREEZE_PALM,spellPulses} = window.gameAudio;
      const rate = 44100;
      window.AudioContext = class extends OfflineAudioContext { constructor(){super(2,128,rate);} };
      const mixer = createMixer(() => true);
      await Promise.all(Object.entries(recordings).map(([key,file]) =>
        mixer.decode(key,Uint8Array.from(atob(file), x=>x.charCodeAt(0)),['rain','water','wind'].includes(key))));
      const sounds = [];
      async function render(id, release, impacts, clear=false) {
        const last = impacts.at(-1)?.time || 0;
        // Some operating systems run at 48 kHz even for 44.1 kHz sources.
        const hz = id==='xianglong' || id==='bow' ? 48000 : rate;
        const windowLength = Math.round(hz*.1);
        const ctx = new OfflineAudioContext(2,Math.ceil((last+2.05)*hz),hz);
        const sound = createSkillSound({ctx,action:ctx.destination,sample:mixer.sample});
        sound.play(release);
        if (clear) {
          for(let i=0;i<16;i++)sound.play({form:'cha',impact:true,hit:true});
          if (sound.active>112) throw Error('unbounded polyphony');
          sound.clear();
          if (sound.active) throw Error('residual voices after pause');
        }
        const ticks = impacts.map(({time,event}) => ctx.suspend(time).then(() => {
          if (event!==null) sound.play({...release,...event,impact:true});
          return ctx.resume();
        }));
        const buffer = await ctx.startRendering();
        await Promise.all(ticks);
        const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
        let peak=0, energy=0, best=0, hash=17;
        for(let i=0;i<l.length;i++){
          const power=l[i]**2+r[i]**2;
          energy+=power;
          if(i>=windowLength)energy-=l[i-windowLength]**2+r[i-windowLength]**2;
          best=Math.max(best,energy);
          peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
          if(i%173===0)hash=(Math.imul(hash,31)+Math.round((l[i]-r[i])*65536))|0;
        }
        sounds.push({id, peak, rms:Math.sqrt(best/(windowLength*2)), hash});
      }
      for(const form of [...forms,...divineWeapons]){
        const release = formCue(form);
        await render(form.id,release,form.skill.pulses.map((p,i)=>({
          time:form.seconds*(form.impact+p.offset), event:contactCue({form,next:i+1},true),
        })));
      }
      for(const skill of [BREEZE_PALM,...ALL_SKILLS]){
        await render(skill.id,{skill:skill.id,delay:skill.delay},skill.shield?[]:
          spellPulses(skill).map(p=>({time:p.delay,event:{pulse:p.index}})));
      }
      for(const [i,time] of [.21,.58,.96].entries()){
        await render('blade'+(i+1),{index:i+1},[{time}]);
      }
      for(const id of ['knife','bow'])await render(id,{form:id},[{time:.18,event:{hit:true}}]);
      for(const skill of ['clones','transform'])await render(skill,{skill},[]);
      await render('fist',{skill:'fist'},[{time:.21,event:{hit:true}}]);
      await render('miss',{form:'dao',basic:true},[{time:.22,event:{hit:false}}]);
      await render('swing',{form:'dao',basic:true},[{time:.22,event:null}]);
      await render('contact',{form:'dao',basic:true},[{time:.22,event:{hit:true}}]);
      await render('pause',{form:'dao'},[],true);
      return sounds;
    },files);
    const table = Object.fromEntries(results.map(x=>[x.id,x]));
    if (process.env.SOUND_LEVELS) console.table(results);
    assert.equal(table.pause.peak,0);
    assert.equal(table.miss.hash,table.swing.hash);
    assert.notEqual(table.contact.hash,table.miss.hash);
    const audible = results.filter(x=>!['pause','miss'].includes(x.id));
    for (const {id,peak,rms} of audible) {
      assert(rms>.004 && rms<.27,id+' · RMS '+rms);
      assert(peak<1.4,id+' · pre-limiter peak '+peak);
    }
    assert.equal(new Set(audible.map(x=>x.hash)).size,audible.length);
    console.log(audible.length+' distinct native renders, miss without contact, voice cap and pause verified');
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
