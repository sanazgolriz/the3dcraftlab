// The 3D Craft Lab — independently swimming, submerged fish.
(() => {
    "use strict";
    const world = document.getElementById("enchanted-forest");
    const viewport = document.getElementById("forest-viewport");
    const background = document.getElementById("forest-background");
    if (!world || !viewport || !background || document.getElementById("living-fish")) return;

    // All distances are in the same 1000 x 563 units as pond.js.
    const FISH_SCALE = 1.0;
    const SWIM_SPEED = 1.0;
    const TAIL_SWAY = 1.0;
    const DAY_OPACITY = 0.80;
    const NIGHT_OPACITY = 0.80;
    const SCARE_RADIUS = 105;
    const SCARE_SPEED = 2.5;
    const FISH = [
        { file: "fish1.png", faces: 1, x: 525, y: 429, size: 73, speed: 22, depth: 0.90 },
        { file: "fish2.png", faces: -1, x: 685, y: 447, size: 83, speed: 19, depth: 1.00 },
        { file: "fish3.png", faces: 1, x: 805, y: 408, size: 65, speed: 26, depth: 0.83 }
    ];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canvas = document.createElement("canvas");
    canvas.id = "living-fish";
    canvas.width = 650; canvas.height = 203;
    canvas.setAttribute("aria-hidden", "true");
    world.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    // A transparent texture sampled by the upgraded pond shader.
    window.forestFishCanvas = canvas;
    const contains = (x,y) => window.forestPondContains?.(x,y) === true;
    const random = (lo,hi) => lo + Math.random() * (hi-lo);
    const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
    const turn = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
    const scratch = document.createElement("canvas");
    scratch.width = 600; scratch.height = 360;
    const sc = scratch.getContext("2d");
    const root = "assets/pond/fish/";
    const states = FISH.map((d,i) => {
        const image = new Image();
        const s = {...d, i, image, sprite:null, heading:i===1?Math.PI:0,
            phase:random(0,6.28), speedFactor:1, targetFactor:1, changeIn:0,
            tx:d.x,ty:d.y,panic:0,stuck:0};
        image.onload = () => {
            // Resize once; don't repeatedly process full-size PNGs every frame.
            const c=document.createElement("canvas");
            c.width=512; c.height=Math.max(1,Math.round(512*image.naturalHeight/image.naturalWidth));
            c.getContext("2d").drawImage(image,0,0,c.width,c.height);
            s.sprite=c;
            if(reduced.matches) draw(0);
        };
        image.onerror=()=>console.warn("Fish asset missing:",root+d.file);
        image.src=root+d.file;
        return s;
    });
    function fits(s,x,y) {
        const rx=s.size*FISH_SCALE*.58, ry=s.size*FISH_SCALE*.23;
        if(!contains(x,y))return false;
        for(let i=0;i<8;i++){
            const a=i*Math.PI/4;
            if(!contains(x+Math.cos(a)*rx,y+Math.sin(a)*ry))return false;
        }
        return true;
    }
    function routeFits(s,x,y) {
        for(let i=1;i<=6;i++)if(!fits(s,s.x+(x-s.x)*i/6,s.y+(y-s.y)*i/6))return false;
        return true;
    }
    function chooseTarget(s, threat=null) {
        let best=null, score=-Infinity;
        for(let i=0;i<65;i++) {
            const x=clamp(s.x+random(-230,230),365,890);
            const y=clamp(s.y+random(-76,76),374,490);
            const dx=x-s.x, dy=(y-s.y)/.48, distance=Math.hypot(dx,dy);
            if(distance<35 || !routeFits(s,x,y))continue;
            const angle=Math.atan2(dy,dx);
            // Prefer gentle forward turns and, when startled, swim away from touch.
            let value=-Math.abs(turn(s.heading,angle))*17 + random(0,30) + Math.min(distance,130)*.12;
            if(threat) value+=Math.hypot(x-threat.x,(y-threat.y)/.48)*1.5;
            if(value>score){score=value;best={x,y};}
        }
        if(best){s.tx=best.x;s.ty=best.y;return;}
        // Safe recovery for a fish close to an irregular shoreline.
        for(const p of [[620,430],[580,420],[710,440],[470,420],[795,410]]) {
            if(routeFits(s,...p)){[s.tx,s.ty]=p;return;}
        }
        s.tx=s.x;s.ty=s.y;
    }
    function update(s,dt) {
        s.panic=Math.max(0,s.panic-dt);
        s.changeIn-=dt;
        if(s.changeIn<=0){s.targetFactor=random(.65,1.35);s.changeIn=random(2,5);}
        s.speedFactor+=(s.targetFactor-s.speedFactor)*(1-Math.exp(-dt*1.1));
        if(Math.hypot(s.tx-s.x,(s.ty-s.y)/.48)<12)chooseTarget(s);
        const aim=Math.atan2((s.ty-s.y)/.48,s.tx-s.x);
        const delta=turn(s.heading,aim);
        const turnRate=s.panic>0?3.8:1.8;
        s.heading+=clamp(delta,-turnRate*dt,turnRate*dt);
        const boost=1+(SCARE_SPEED-1)*Math.min(1,s.panic/.8);
        const speed=s.speed*SWIM_SPEED*s.speedFactor*boost*(1-.55*Math.min(1,Math.abs(delta)/Math.PI));
        const x=s.x+Math.cos(s.heading)*speed*dt;
        const y=s.y+Math.sin(s.heading)*speed*.48*dt;
        if(fits(s,x,y)) {s.x=x;s.y=y;s.stuck=0;}
        else {s.stuck+=dt;if(s.stuck>.3){chooseTarget(s);s.stuck=0;}}
        s.phase+=dt*(4.3+speed*.075);
    }
    function drawFish(s,t,night) {
        if(!s.sprite)return;
        const img=s.sprite, sw=img.width, sh=img.height;
        const bw=512, bh=sh;
        sc.clearRect(0,0,scratch.width,scratch.height);
        // Bend the actual artwork in adjacent strips, with motion increasing towards the tail.
        // Normalize every sprite to face right on this scratch texture.
        sc.save();
        sc.translate(44, (scratch.height-bh)/2);
        const strips=36, step=bw/strips;
        function displacement(u) {
            const tail=1-u;
            return Math.sin(s.phase-u*7.5)*Math.pow(tail,1.75)*25*TAIL_SWAY*(s.panic>0?1.35:1);
        }
        for(let i=0;i<strips;i++) {
            const u=i/strips, x=i*step;
            const a=displacement(u), b=displacement((i+1)/strips);
            const sourceX=s.faces===1?x:bw-x-step;
            sc.save();
            sc.transform(1,(b-a)/step,0,1,x,a);
            if(s.faces===-1){sc.translate(step,0);sc.scale(-1,1);}
            sc.drawImage(img,sourceX,0,step,sh,0,0,step+.35,bh);
            sc.restore();
        }
        sc.restore();
        const facing=Math.cos(s.heading)>=0?1:-1;
        const foreshorten=.26+.74*Math.abs(Math.cos(s.heading));
        const tilt=Math.atan2(Math.sin(s.heading)*.48,Math.abs(Math.cos(s.heading))+.28)*facing*.65;
        const size=s.size*FISH_SCALE*(.91+(s.y-375)/420);
        const ratio=spriteAspect(s);
        ctx.save();
        ctx.translate(s.x,s.y+Math.sin(t*1.3+s.i)*.6);
        ctx.rotate(tilt);
        ctx.scale(facing*foreshorten,1);
        // The background still shows through, suggesting depth rather than a floating sticker.
        ctx.globalAlpha=(DAY_OPACITY+(NIGHT_OPACITY-DAY_OPACITY)*night)*s.depth;
        ctx.filter=`brightness(${1-night*.13}) saturate(${.77-night*.08})`;
        const h=size*ratio*.84;
        ctx.drawImage(scratch,44,0,bw,scratch.height,-size/2,-h*scratch.height/bh/2,size,h*scratch.height/bh);
        ctx.restore();
    }
    function spriteAspect(s){return s.sprite.height/s.sprite.width;}
    function draw(t) {
        ctx.setTransform(1,0,0,1,0,0);
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.setTransform(1,0,0,203/(563*.36),-300,-563*.60*203/(563*.36));
        const n=parseFloat(getComputedStyle(background,"::before").opacity);
        const night=Number.isFinite(n)?n:Number(document.documentElement.classList.contains("night-mode"));
        for(const s of [...states].sort((a,b)=>a.y-b.y))drawFish(s,t,night);
        canvas.style.visibility=window.forestPondFishComposited?"hidden":"visible";
    }
    let last=0,time=0,frame=0;
    function tick(now) {
        frame=0;
        if(document.hidden || reduced.matches)return;
        const dt=last?Math.min((now-last)/1000,.045):0;last=now;time+=dt;
        for(const s of states)update(s,dt);
        draw(time);
        frame=requestAnimationFrame(tick);
    }
    function resume(){
        if(frame)cancelAnimationFrame(frame);frame=0;last=0;
        if(reduced.matches)draw(0);
        else if(!document.hidden)frame=requestAnimationFrame(tick);
    }
    // Pointer interactions do not interfere with the existing forest or lily controls.
    const held=new Set();let lastScare=0;
    function scare(e){
        if(reduced.matches||held.size!==1)return;
        const p=window.forestPondPoint?.(e);
        if(!p)return;
        for(const s of states){
            const distance=Math.hypot(s.x-p.x,(s.y-p.y)*1.7);
            if(distance<SCARE_RADIUS){
                if(s.panic<.65){chooseTarget(s,p);s.panic=random(1.0,1.55);}
                else s.panic=Math.max(s.panic,.85);
            }
        }
    }
    viewport.addEventListener("pointerdown",e=>{
        if(e.button!==0||e.target.closest("a,button,summary,details,input,textarea,select,[role='button']"))return;
        held.add(e.pointerId);scare(e);
    },true);
    viewport.addEventListener("pointermove",e=>{
        const now=performance.now();if(!held.has(e.pointerId)||now-lastScare<100)return;
        lastScare=now;scare(e);
    },true);
    for(const name of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(name,e=>held.delete(e.pointerId),true);
    document.addEventListener("visibilitychange",()=>{held.clear();resume();});
    reduced.addEventListener("change",resume);
    states.forEach(s=>{
        if(!fits(s,s.x,s.y)){s.x=620+s.i*35;s.y=425+s.i*7;}
        chooseTarget(s);
    });
    resume();
})();
