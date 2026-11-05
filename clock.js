const DAY=86400000;
// The browser uses its monotonic timer, independent of device wall-clock changes.
// Sequence and server time checks discard overlapping/stale poll responses.
export function createWorldClock(monotonic=()=>performance.now()) {
  let sample=null,lastSequence=-1;
  return {
    sync(world,sequence,sentAt,receivedAt=monotonic()) {
      if(sequence<lastSequence||!Number.isFinite(world.worldNow))return false;
      if(sample&&sample.started===world.started&&world.now<sample.serverNow)return false;
      const same=sample&&sample.started===world.started&&sample.anchor===world.clock?.anchorWorld;
      const estimated=world.worldNow+Math.max(0,receivedAt-sentAt)/2*(world.timeScale||1440);
      const previous=sample?sample.value+Math.max(0,receivedAt-sample.at)*sample.scale:estimated;
      sample={value:same?Math.max(previous,estimated):estimated,at:receivedAt,scale:world.timeScale||1440,
        started:world.started,serverNow:world.now,anchor:world.clock?.anchorWorld,origin:world.clock?.anchorWorld??world.started};
      lastSequence=sequence;return true;
    },
    read(){
      if(!sample)return null;
      const time=sample.value+Math.max(0,monotonic()-sample.at)*sample.scale;
      const elapsed=Math.max(0,time-sample.origin);
      return {time,day:Math.floor(elapsed/DAY)+1,secondsToDay:Math.ceil((DAY-elapsed%DAY)/sample.scale/1000)};
    }
  };
}
