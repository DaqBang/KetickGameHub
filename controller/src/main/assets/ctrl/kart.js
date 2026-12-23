'use strict';
// UI revisions own the input callbacks. Telemetry updates text without replacing held controls.
const KartPad = {
  mount(u,box) {
    const color=/^#[0-9a-f]{6}$/i.test(u.color)?u.color:'#00e5ff';
    box.innerHTML=`<section class="kartpad" style="--paint:${color}">
      <div class="kartbar"><strong>K<span> / </span>KART <i>03</i></strong><b class="driver">P${u.slot+1}</b>
        <div><small>POS</small><b id="kPos">—</b></div>
        <div><small>LAP</small><b id="kLap">—</b></div>
        <div><small id="kClock">TIME</small><b id="kTime">—</b></div>
      </div>
      <div class="kdrive">
        <div class="wheel"><div class="rim"><div class="spokes"><i></i><i></i><i></i></div>
          <strong>K</strong></div></div>
        <div class="kmode"><small>SKYLINE</small><b id="kState">GRID</b>
          <button class="pill ktilt">Tilt</button><span>Drag to steer</span></div>
        <div class="pedals"><button class="brake"><i></i>BRAKE</button><button class="gas"><i></i>GAS</button></div>
      </div>
    </section>`;
    const el=s=>box.querySelector(s);
    const tilt=el('.ktilt'),wheel=el('.wheel');
    let steer=0, gas=false, brake=false, closed=false, last=-1;
    const rotate=value=>{
      steer=Math.max(-100,Math.min(100,Math.round(value*100)));
      wheel.style.setProperty('--turn',steer*1.05+'deg');
    };
    const transmit=()=>{
      if (closed || u!==S.ui || !Number.isFinite(Motion.offset)) return;
      const stamp=Math.floor(performance.now()+Motion.offset);
      if (stamp<=last) return;
      last=stamp;
      send({t:'input',drive:[steer,brake?-1:gas?1:0,stamp]},u);
    };
    const neutral=()=>{
      gas=brake=false;
      rotate(0);
      transmit();
    };
    const pulse=setInterval(transmit,60);
    Touch.stick(wheel,x=>{Motion.stop();rotate(x);transmit();});
    Touch.button(el('.gas'),()=>{gas=true;transmit();vib(16);},()=>{gas=false;transmit();});
    Touch.button(el('.brake'),()=>{brake=true;transmit();vib(24);},()=>{brake=false;transmit();});
    tilt.hidden=!controllerIO.motionStart || Smart.manual;
    tilt.onclick=()=>{
      if (closed || u!==S.ui || Touch.paused) return;
      if (Motion.source) {controllerIO.motionCenter();rotate(0);transmit();return;}
      if (Motion.start('STEERING',f=>rotate(f.x),()=>{
        rotate(0);tilt.textContent='Tilt';transmit();
      })) tilt.textContent='Recenter';
      else toast('Sensor tiada · Seret stereng');
    };
    const stop=()=>{
      if (closed) return;
      clearInterval(pulse);
      Motion.stop();
      neutral();
      closed=true;
    };
    this.receive=m=>{
      if (u!==S.ui || m.round!==u.seq || !Array.isArray(m.row) || m.row.length!==6 || !m.row.every(Number.isFinite)) return;
      const [place,lap,elapsed,finish]=m.row;
      el('#kPos').textContent=place+'/'+u.total;
      el('#kLap').textContent=lap+'/3';
      el('#kTime').textContent=((finish>=0?finish:elapsed)/1000).toFixed(2);
      el('#kClock').textContent=finish>=0?'TOTAL':'LAP SEC';
      el('#kState').textContent=finish>=0?'FINISH':m.done?'DNF':m.count>0?m.count:'RACE';
      if (finish>=0 || m.done) {
        stop();
        el('.kdrive').classList.add('parked');
      }
    };
    this.neutral=neutral;
    S.cleanup=()=>{stop();this.receive=this.neutral=null;};
  }
};
