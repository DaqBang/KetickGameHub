'use strict';
const ClubPad = {
  mount(u,box) {
    const lane=u.game==='bowl3d';
    box.innerHTML=`<section class="kartpad clubpad">
      <div class="kartbar"><strong>${lane?'BOWLING':'HUNTER'} <span>/ P${u.slot+1}</span></strong>
      <div><small>${lane?'FRAME':'WAVE'}</small><b id="stageNo">—</b></div>
      <div><small>SCORE</small><b id="points">0</b></div>
      <div><small>LEFT</small><b id="secs">—</b></div></div>
      <div class="playzone"><div class="surface ${lane?'swipe':'huntpad'}">
      <i></i><strong>${lane?'⌃':'+'}</strong><span>${lane?'SWIPE UP TO ROLL':'DRAG TO AIM'}</span></div>
      <div class="clubtools"><b id="clubStatus">SYNC</b>
      <button class="pill sensor"></button>
      ${lane?'<p>Hold phone securely. Use controlled gestures. Never throw the device.</p>':'<button class="fire">FIRE</button>'}
      </div></div></section>`;
    const el=s=>box.querySelector(s), pad=el('.surface'), sensor=el('.sensor');
    if (/^#[0-9a-f]{6}$/i.test(u.color)) el('.clubpad').style.setProperty('--paint',u.color);
    let x=0,y=0,epoch=0,ready=false,done=false,last=-1,swings=null,owner=null;
    function aim(a,b) {
      x=Math.max(-100,Math.min(100,Math.round(a)));
      y=Math.max(-100,Math.min(100,Math.round(b)));
      pad.style.setProperty('--px',50+x*.43+'%');
      pad.style.setProperty('--py',50+y*.40+'%');
    }
    function push(fire=false) {
      if (!epoch || done || u!==S.ui || Touch.paused || document.hidden || Smart.sheet ||
          !Number.isFinite(Motion.offset) || (fire && !ready)) return;
      const at=Math.max(last+1,Math.floor(performance.now()+Motion.offset));
      last=at;
      send({t:'input',action:[epoch,lane&&!fire?0:x,lane&&!fire?0:y,+fire,at]},u);
      if (fire) vib(24);
    }
    function neutral() { aim(0,0); swings=null; }
    const reset=()=>{sensor.textContent=lane?'Arm swing':'Motion aim';neutral();};
    reset();
    sensor.hidden=Smart.manual || !controllerIO.motionStart;
    sensor.onclick=()=>{
      if (done || (lane&&!ready)) return;
      if (Motion.source) {
        if (lane) Motion.stop();
        else {controllerIO.motionCenter();neutral();}
        return;
      }
      if (Motion.start(lane?'SPORTS':'AIM',f=>{
        if (!lane) return aim(f.x*100,f.y*100);
        if (swings!==null && f.swings===swings+1 && ready) {
          aim(f.x*80,Math.min(100,45+Math.abs(f.y)*55));
          push(true);
          Motion.stop();
          return;
        }
        swings=f.swings;
      },reset)) sensor.textContent=lane?'Disarm':'Recenter';
      else toast('Sensor unavailable · Use touch');
    };
    Touch.bind(pad,e=>{
      if (done || owner!==null || (lane&&!ready)) return;
      owner=e.pointerId;
      Motion.stop();
      const rect=pad.getBoundingClientRect(), start=performance.now(), revision=epoch;
      const move=ev=>{
        if (lane) aim((ev.clientX-e.clientX)*200/rect.width,(e.clientY-ev.clientY)*140/rect.height);
        else aim((ev.clientX-rect.left)*200/rect.width-100,(ev.clientY-rect.top)*200/rect.height-100);
      };
      move(e);
      return {move,end:cancelled=>{
        owner=null;
        if (lane && !cancelled && revision===epoch && y>=10 && performance.now()-start<2200) push(true);
        if (lane || cancelled) neutral();
      }};
    });
    if (!lane) Touch.button(el('.fire'),()=>push(true));
    const pulse=setInterval(()=>push(),lane?120:60);
    this.neutral=neutral;
    this.receive=m=>{
      if (m.round!==u.seq || u!==S.ui || !Array.isArray(m.row) || m.row.length!==6 || !m.row.every(Number.isFinite)) return;
      const [score,stage,active,next,secs,extra]=m.row;
      if (epoch!==next) {Touch.release();Motion.stop();neutral();}
      epoch=next;
      done=m.done;
      ready=!done && !m.count && (!lane || (active===u.slot && !extra));
      el('#stageNo').textContent=stage;
      el('#secs').textContent=secs+'s';
      el('#points').textContent=score;
      el('#clubStatus').textContent=done?'FINAL':m.count?'READY '+m.count:!lane?'TEAM '+active+'/'+extra:
        active!==u.slot?'P'+(active+1)+' TURN':extra?'ROLLING':'YOUR TURN';
      sensor.disabled=done || (lane&&!ready);
      pad.classList.toggle('locked',!ready);
      if (done || (lane&&!ready)) Motion.stop();
      if (done) clearInterval(pulse);
    };
    S.cleanup=()=>{done=true;clearInterval(pulse);Motion.stop();this.neutral=this.receive=null;};
  }
};
