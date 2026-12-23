const test = require('node:test');
const assert = require('node:assert/strict');
const {TouchRouter,AimCalibration} = require('../controller/src/main/assets/ctrl/input.js');

function control() {
  const listeners = {}, classes = new Set();
  return {
    addEventListener(type, fn) { listeners[type] = fn; },
    getBoundingClientRect: () => ({left:0, top:0, width:100, height:100}),
    style: {setProperty() {}},
    classList: {
      contains: name => classes.has(name),
      add: name => classes.add(name),
      remove: name => classes.delete(name)
    },
    fire(type, pointerId, clientX=50, clientY=50) {
      listeners[type]({pointerId,clientX,clientY,preventDefault() {}});
    }
  };
}

test('independent pointers, duplicate presses and lost capture', () => {
  const router = new TouchRouter(), left = control(), right = control(), changes = [];
  for (const button of [left,right]) {
    router.button(button,e=>changes.push(e.pointerId),(e,cancel)=>changes.push([e.pointerId,cancel]));
  }
  left.fire('pointerdown',1);
  left.fire('pointerdown',2);
  right.fire('pointerdown',1);
  right.fire('pointerdown',2);
  left.fire('lostpointercapture',1);
  left.fire('pointerup',1);
  right.fire('pointerup',2);
  assert.deepEqual(changes,[1,2,[1,true],[2,false]]);
  assert.equal(router.active.size,0);
});

test('joystick dead zone, radial limit and neutral release', () => {
  const router = new TouchRouter(), pad = control();
  let x,y;
  router.stick(pad,(a,b)=>{ x=a; y=b; });
  pad.fire('pointerdown',5,53,51);
  assert.deepEqual([x,y],[0,0]);
  pad.fire('pointermove',5,200,200);
  assert.ok(Math.abs(Math.hypot(x,y)-1)<1e-8);
  pad.fire('pointercancel',5);
  pad.fire('pointermove',5,20,20);
  assert.deepEqual([x,y],[0,0]);
});

test('pause, disconnect and detached controls cannot resume an old input', () => {
  const router = new TouchRouter(), button = control();
  let presses=0, releases=0;
  router.button(button,()=>presses++,()=>releases++);
  router.paused=true;
  button.fire('pointerdown',1);
  router.paused=false;
  button.fire('pointerdown',2);
  router.invalidate();
  button.fire('pointerdown',3);
  button.fire('pointerup',2);
  assert.deepEqual([presses,releases],[1,1]);
});

test('orientation requires real finite samples, sensitivity rejects invalid preferences', () => {
  for (const beta of [null,undefined,Infinity,NaN,'1',181]) {
    assert.equal(AimCalibration.valid({alpha:0,beta,gamma:0}),false);
  }
  assert.ok(AimCalibration.valid({alpha:0,beta:-30,gamma:0}));
  assert.deepEqual(['0.5','2','Infinity','',-1,3].map(AimCalibration.sensitivity),[.5,2,1,1,1,1]);
});

test('calibration preserves heading across north and limits pitch', () => {
  const aim = new AimCalibration();
  aim.center(Math.PI-.1,.25,1);
  const view = aim.sample(.1-Math.PI,.5,2);
  assert.ok(Math.abs(view.yaw-1.4)<1e-8);
  assert.equal(view.pitch,.5);
  aim.center(0,-1);
  assert.deepEqual(aim.sample(0,1,2),{yaw:0,pitch:1.5});
});

test('browser tilt checks context, policy and consent and releases its listener',async()=>{
  const code=require('node:fs').readFileSync(__dirname+'/../controller/src/main/assets/ctrl/motion.js','utf8');
  let handler,clock=1000,permission='denied';
  const win={DeviceOrientationEvent:{requestPermission:async()=>permission},
    addEventListener:(name,f)=>handler=f,removeEventListener:()=>handler=null};
  const doc={permissionsPolicy:{allowsFeature:()=>false}},ui={};
  const motion=Function('controllerIO','window','document','Touch','Smart','S','performance','screen',
    code+'\nreturn Motion;')({browser:true,getPref:()=>''},win,doc,{}, {gain:1},{ui},{now:()=>clock},{});
  const samples=[];
  const start=()=>motion.browserTilt(ui,f=>samples.push(f.x),()=>{});
  assert.equal(await start(),false);
  win.isSecureContext=true;
  assert.equal(await start(),false);
  doc.permissionsPolicy.allowsFeature=()=>true;
  assert.equal(await start(),false);
  permission='granted';
  assert.equal(await start(),true);
  try {
    handler({timeStamp:clock,beta:0,gamma:0});
    clock+=60;
    handler({timeStamp:0,beta:0,gamma:20});
    handler({timeStamp:clock,beta:0,gamma:Infinity});
    handler({timeStamp:clock,beta:0,gamma:20});
    assert.equal(samples.length,2);
    assert.ok(samples[0]===0 && samples[1]>0);
  } finally { motion.stop(); }
  assert.equal(handler,null);
});
