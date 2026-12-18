"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const K = require("../js/standard-kalimba.js");
const score = require("../js/score-converter.js");
const base = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(base,"index.html"),"utf8");
const songs = JSON.parse(html.match(/id="songchart"[^>]*>([\s\S]*?)<\/script>/)[1]);
const C = [261.626,293.665,329.628,349.228,391.995,440,493.883,523.251,587.33,
 659.255,698.456,783.991,880,987.767,1046.502,1174.659,1318.51];
assert.deepEqual(K.tines,[16,14,12,10,8,6,4,2,1,3,5,7,9,11,13,15,17]);
C.forEach((hz,i)=>assert.ok(Math.abs(K.hz(i+1)-hz)<.001));
const one = note => K.validate({beats:4, notes:[{number:1,beat:0,length:1,...note}]});
for (const alter of [-1,1,2,null,NaN,"0",false]) assert.ok(one({alter}).length);
for (const number of [-1,0,18,1.5,"2",null,NaN]) {
  assert.ok(one({number}).length);
  assert.throws(()=>K.hz(number),RangeError);
}
assert.deepEqual(one({alter:0}),[]);
assert.deepEqual(one({}),[]);
assert.ok(songs.length);
assert.equal(new Set(songs.map(c=>c.slug)).size,songs.length);
let count=0, stages=0;
for (const c of songs) {
  assert.deepEqual(K.validate(c),[],c.title);
  assert.ok(c.source && c.firstNoteSec>=0 && c.sourceBpm>0 && c.beats>0,c.title);
  if (c.tuning) assert.deepEqual(c.tuning,K.midi,c.title);
  if (!c.unaccompanied) assert.ok(fs.statSync(path.join(base,"sound",c.slug+"-mr.mp3")).size>0);
  for (const n of c.notes) {
    assert.ok(Math.abs(n.videoSec-c.firstNoteSec-n.beat*60/c.sourceBpm)<=.1,c.title+" 원본 시각 "+n.videoSec);
    count++;
  }
  for (const p of c.modes) {
    const notes=c.notes.filter(n=>!p.melodyOnly||n.main!==false);
    const model=score.build({...c,bpm:p.bpm,partCode:p.code,melodyOnly:!!p.melodyOnly,notes},notes,{allNotes:c.notes});
    stages++;
    assert.equal(model.noteIndex.length,notes.length);
    for (const [i,n] of notes.entries()) {
      const event=model.noteIndex[i],bar=model.measures[event.measure];
      assert.equal(event.rawBeat,n.beat);
      if(n.scoreBeat!=null){
        const symbol=bar.voices[event.voice-1].events[event.event];
        assert.equal(bar.startTick+symbol.offsetTick,n.scoreBeat*48);
      }
      assert.ok(n.beat>=bar.rawStart-1e-6 && n.beat<bar.rawEnd,c.slug+" 구간 경계 "+i);
    }
  }
}
console.log("C조 17키 통과",songs.length,"곡",count,"음",stages,"단계");
