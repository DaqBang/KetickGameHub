'use strict';
// One foreground consumer. Sensor frames never contain a game action or a score.
const Motion = {
  prefs() {
    const read = (key, fallback,min,max) => {
      const value = Number(controllerIO.getPref(key) || fallback);
      return Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
    };
    return {dead:read('dead',8,0,35), smooth:read('smooth',45,0,90),
      hz:read('sampleHz',50,30,100), tx:read('sendHz',20,10,30)};
  },
  stop() {
    this.request = null;
    if (this.orientation) window.removeEventListener('deviceorientation',this.orientation);
    this.orientation = this.browserCenter = null;
    clearInterval(this.timer);
    if (this.source) controllerIO.motionStop?.();
    this.source = '';
    const release = this.release;
    this.release = null;
    release?.();
  },
  start(profile,receive,release) {
    this.stop();
    if (Touch.paused || document.hidden || Smart.manual || !controllerIO.motionStart) return false;
    const {dead,smooth,hz,tx} = this.prefs();
    this.source = controllerIO.motionStart(profile,Smart.gain,dead/100,smooth/100,hz,tx);
    if (!this.source) return false;
    this.release = release;
    let last = -1, seen = performance.now(), next = 0;
    this.timer = setInterval(()=>{
      const now = performance.now();
      if (Touch.paused || document.hidden || Smart.manual || now-seen>(last<0?1500:300)) return this.stop();
      if (now<next) return;
      let f;
      try {
        const raw = controllerIO.motionRead();
        if (!raw) return;
        f = JSON.parse(raw);
      } catch (_) { return this.stop(); }
      if (!f || !Number.isSafeInteger(f.at) || f.at<=last || !Number.isFinite(f.age) || f.age<0 || f.age>200 ||
          ![f.x,f.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1) ||
          !Array.isArray(f.q) || f.q.length!==4 || !f.q.every(Number.isFinite) || Math.abs(Math.hypot(...f.q)-1)>.002 ||
          !Number.isFinite(f.hz) || f.hz<0 || !Number.isSafeInteger(f.swings)) return;
      last = f.at;
      seen = now;
      next = now+1000/tx;
      const a = (screen.orientation?.angle || 0)*Math.PI/180;
      const [x,y] = [f.x,f.y];
      f.x = x*Math.cos(a)-y*Math.sin(a);
      f.y = y*Math.cos(a)+x*Math.sin(a);
      receive(f);
    }, Math.ceil(500/tx));
    return true;
  },
  aim(view) {
    if (Smart.sheet || view.dead) return;
    this.start('AIM',({q:[w,x,y,z]})=>{
      view.dir = [-2*(x*z+w*y),2*(w*x-y*z),2*(x*x+y*y)-1];
      view.up = [2*(x*z-w*y),2*(y*z+w*x)];
      view.lastMotion = performance.now();
      if (!view.gyro) {
        view.gyro = true;
        view.center.textContent = 'Gerakan · Pusat';
        const stick = view.box.querySelector('.stick');
        if (stick) stick.hidden = true;
        view.note('');
        view.placeAnchor?.();
      }
    },()=>{ view.lastMotion = -Infinity; });
  },
  browserAvailable() {
    if (!controllerIO.browser || !window.isSecureContext || !window.DeviceOrientationEvent) return false;
    const policy = document.permissionsPolicy || document.featurePolicy;
    return ['accelerometer','gyroscope'].every(name=>!policy?.allowsFeature || policy.allowsFeature(name));
  },
  // Explicit user gesture only. The HTTP QR endpoint disables these sensors.
  async browserTilt(u,receive,release) {
    if (!this.browserAvailable()) return false;
    const request = this.request = {};
    try {
      const api = window.DeviceOrientationEvent;
      if (api.requestPermission && await api.requestPermission() !== 'granted') return false;
    } catch (_) { return false; }
    if (request!==this.request || u!==S.ui || Touch.paused || document.hidden) return false;
    this.source = 'DeviceOrientation';
    this.release = release;
    const cfg = this.prefs(), dead = cfg.dead/100;
    let center, x=0, y=0, last=-Infinity, seen=performance.now();
    const axis = value=>Math.sign(value)*Math.min(1,Math.max(0,Math.abs(value)*Smart.gain/30-dead)/(1-dead));
    this.browserCenter = ()=>{ center=null; x=y=0; };
    this.orientation = e=>{
      const now = performance.now();
      if (now-last<1000/cfg.tx || !Number.isFinite(e.timeStamp) || now-e.timeStamp>200 ||
          e.timeStamp>now+5 || !Number.isFinite(e.gamma) || Math.abs(e.gamma)>90 ||
          !Number.isFinite(e.beta) || Math.abs(e.beta)>180) return;
      if (!center) center = [e.gamma,e.beta];
      const a = (screen.orientation?.angle || 0)*Math.PI/180;
      const dx = axis(e.gamma-center[0]), dy = axis(e.beta-center[1]);
      x += (dx*Math.cos(a)-dy*Math.sin(a)-x)*(1-cfg.smooth/100);
      y += (dy*Math.cos(a)+dx*Math.sin(a)-y)*(1-cfg.smooth/100);
      seen=last=now;
      receive({x,y,age:Math.max(0,now-e.timeStamp)});
    };
    window.addEventListener('deviceorientation',this.orientation);
    this.timer=setInterval(()=>{
      if (performance.now()-seen>(center?300:1500)) this.stop();
    },50);
    return true;
  },
  pilot(u,box) {
    const button = box.querySelector('.tilt');
    if ((!controllerIO.motionStart && !this.browserAvailable()) || !Number.isFinite(u.motionAt)) { button.hidden = true; return; }
    button.onclick = async () => {
      if (u!==S.ui || Touch.paused || Touch.active.size) return;
      if (this.source) {
        if (this.browserCenter) this.browserCenter(); else controllerIO.motionCenter();
        send({t:'input',move:[0,0]},u);
        return;
      }
      if (Smart.manual && !controllerIO.browser) return toast('Matikan Sentuhan sahaja dalam Tetapan');
      const receive = f=>{
        const stamp = Math.floor(performance.now()+this.offset-f.age);
        send({t:'input',motion:[Math.round(f.x*100),Math.round(f.y*100),stamp]},u);
      };
      const release = ()=>{
        button.textContent='Aktifkan condong';
        send({t:'input',move:[0,0]},u);
      };
      const started = controllerIO.browser ? await this.browserTilt(u,receive,release) : this.start('STEERING',receive,release);
      button.textContent = started ? 'Pusat semula' : 'Aktifkan condong';
      if (!started) toast('Sensor tiada · Guna joystick');
    };
  }
};

Motion.lab = function(sheet,caps) {
  const cfg = this.prefs();
  const supported = controllerIO.motionStart && (caps.rotation||caps.gameRotation||caps.accel);
  const slider = (label,key,value,min,max,unit,step=1) => `<label>${label}<output>${value}${unit}</output>
    <input data-config="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}"></label>`;
  sheet.innerHTML = `<section class="motion-lab">
    <header>${Neon.brand}<button class="pill" id="exitLab">Tutup</button></header>
    <div class="lab-head"><small>SMART CONTROLLER &nbsp; / &nbsp; MOTION</small><h1>Motion Lab</h1></div>
    <nav>${['Kalibrasi','Tetapan','Diagnostik'].map((name,i)=>`<button class="pill" data-tab="${i}">${name}</button>`).join('')}</nav>
    <div class="lab-panel n-panel">
      <div class="lab-top"><b id="labState"></b><span id="labSource"></span></div>
      <article><div class="scope"><div class="zone"></div><i></i><strong>K</strong></div>
        <h2>Posisi neutral</h2><p id="labHint">Pegang telefon dengan selesa dan tekan Pusat.</p>
        <button id="zero" class="n-action">Pusat</button>
      </article>
      <article hidden>
        <label>Profil ujian<select id="profile"><option value="STEERING">Stereng</option><option value="AIM">Sasaran</option><option value="SPORTS">Sukan</option></select></label>
        ${slider('Kepekaan','gain',Smart.gain,.5,2,'×',.1)}
        ${slider('Zon mati','dead',cfg.dead,0,35,'%')}
        ${slider('Pelicinan','smooth',cfg.smooth,0,90,'%')}
        ${slider('Sampel','sampleHz',cfg.hz,30,100,' Hz',10)}
        ${slider('Penghantaran','sendHz',cfg.tx,10,30,' Hz',5)}
      </article>
      <article hidden><div class="meters">${['Sampel diterima','Usia sampel','Paksi X','Paksi Y','Ayunan','RTT sesi'].map(s=>`<div>${s}<b>—</b></div>`).join('')}</div>
        <div class="readout">QUATERNION &nbsp; W · X · Y · Z<code>—</code></div>
        <p id="devices"></p>
      </article>
    </div></section>`;
  sheet.scrollTop=0;
  const el = s=>sheet.querySelector(s);
  const status = s=>el('#labState').textContent=s;
  el('#devices').textContent = [['gyro','Giroskop'],['accel','Pecutan'],['rotation','Rotasi'],['gameRotation','Game RV']]
    .map(([key,label])=>label+' '+(caps[key]===true?'✓':caps[key]===false?'×':'—')).join('   ·   ');
  el('#exitLab').onclick=()=>Smart.close();
  const tabs=sheet.querySelectorAll('[data-tab]');
  tabs.forEach((b,i)=>b.onclick=()=>{
    tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
    sheet.querySelectorAll('article').forEach((a,j)=>a.hidden=i!==j);
  });
  tabs[0].click();
  const meters=sheet.querySelectorAll('.meters b');
  const idle=()=>{
    status('Sentuhan');
    meters.forEach(m=>m.textContent='—');
    el('code').textContent='—';
    el('.scope strong').style.transform='';
    el('#zero').disabled=true;
    el('#labHint').textContent=Smart.manual && !controllerIO.browser?'Matikan Sentuhan sahaja untuk menggunakan sensor.':'Tiada data sensor. Gunakan kawalan sentuh.';
  };
  const begin=()=>{
    this.stop();
    idle();
    el('.zone').style.width=this.prefs().dead+'%';
    el('#labSource').textContent='Joystick';
    if (!supported || Smart.manual) return;
    let fresh=true;
    if (this.start(el('#profile').value,f=>{
      if (fresh) { status('Aktif'); fresh=false; }
      el('#zero').disabled=false;
      el('.scope strong').style.transform=`translate(${f.x*220}%,${f.y*220}%)`;
      [f.hz ? f.hz.toFixed(1)+' Hz':'—',f.age+' ms',f.x.toFixed(2),f.y.toFixed(2),f.swings,S.rtt==null?'—':S.rtt+' ms']
        .forEach((value,i)=>meters[i].textContent=value);
      el('code').textContent=f.q.map(v=>v.toFixed(3)).join('  ');
    },idle)) {
      status('Menunggu');
      el('#labSource').textContent=this.source;
      el('#labHint').textContent='Pegang telefon dengan selesa dan tekan Pusat.';
    }
  };
  el('#zero').onclick=()=>{controllerIO.motionCenter();status('Dikalibrasi');vib(25);};
  el('#profile').onchange=begin;
  sheet.querySelectorAll('input').forEach(input=>{
    input.oninput=()=>input.previousElementSibling.textContent=input.value+input.dataset.unit;
    input.onchange=()=>{
      controllerIO.setPref(input.dataset.config,input.value);
      if(input.dataset.config==='gain') Smart.gain=Number(input.value);
      begin();
    };
  });
  begin();
};
