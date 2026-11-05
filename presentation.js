// Display labels never change eligibility, age, inventory or simulation state.
export function lifeStage(age) {
  return age<13?'Child':age<18?'Teen':age<60?'Adult':'Elder';
}
export function describeAction(value) {
  if(typeof value==='string')return value.trim()||'Looking around';
  if(!value||typeof value!=='object')return 'Looking around';
  const type=String(value.type||value.action||'').toLowerCase();
  const subject=String(value.resource||value.material||value.target||'').slice(0,80);
  const labels={move:'Moving',wander:'Exploring nearby',explore:'Exploring',gather:`Gathering ${subject}`.trim(),
    eat:'Eating',drink:'Drinking',rest:'Resting',talk:subject?`Talking to ${subject}`:'Talking',
    test:'Testing a prototype',build:'Building',invent:'Developing an idea',experiment:'Experimenting'};
  return Object.hasOwn(labels,type)?labels[type]:'Looking around';
}
