// The 3D Craft Lab — floating water lilies
(() => {
    "use strict";
    const world = document.getElementById("enchanted-forest");
    if (!world || document.getElementById("living-lilies")) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const root = "assets/pond/lilies/";
    // x/y are waterline anchors in the pond engine's 1000 x 563 units.
    // w/h are sprite dimensions in those same units.
    const designs = [
        { x: 436, y: 410, w: 78, h: 43, anchor: 79, kind: "lotus", file: "lotus-pink.png", label: "Pink water lily" },
        { x: 720, y: 385, w: 68, h: 24, anchor: 50, kind: "double", file: "lily-pads-double.png", label: "Pair of floating lily pads" },
        { x: 856, y: 405, w: 66, h: 25, anchor: 50, kind: "pad", file: "lily-pad.png", label: "Floating green lily pad" },
        { x: 701, y: 474, w: 106, h: 53, anchor: 79, kind: "flower", file: "lily-pad.png", label: "Large pink water lily" }
    ];
    const MAX_DRIFT_X = 11; // maximum horizontal movement in forest units
    const MAX_DRIFT_Y = 50;
    const PUSH = 22;         // initial tap impulse
    const ROTATION = 15;      // maximum rocking angle in degrees
    const layer = document.createElement("div");
    layer.id = "living-lilies";
    world.appendChild(layer);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const states = designs.map((d, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `floating-lily lily-${d.kind}`;
        button.setAttribute("aria-label", `Gently nudge ${d.label.toLowerCase()}`);
        button.style.width = `${d.w / 10}%`;
        button.style.height = `${d.h / 563 * 100}%`;
        button.style.setProperty("--lily-anchor", `${d.anchor}%`);
        button.style.zIndex = String(Math.round(d.y));
        const img = document.createElement("img");
        img.src = root + d.file; img.alt = ""; img.draggable = false;
        img.className = "lily-art";
        button.appendChild(img);
        if (d.kind === "flower") {
            const bloom = document.createElement("img");
            bloom.src = root + "lily-flower.png";
            bloom.alt = ""; bloom.draggable = false;
            bloom.className = "lily-bloom";
            button.appendChild(bloom);
        }
        layer.appendChild(button);
        const s = { ...d, button, i, dx:0, dy:0, vx:0, vy:0, angle:0, spin:0, px:d.x, py:d.y };
        button.addEventListener("click", e => {
            // Native button click also supports touch and keyboard activation.
            if (reduced.matches) return;
            const r = world.getBoundingClientRect();
            let ax = e.detail && r.width ? s.px - (e.clientX-r.left)*1000/r.width : 0;
            let ay = e.detail && r.height ? (s.py - (e.clientY-r.top)*563/r.height)*2 : 0;
            if (Math.hypot(ax,ay) < 2) { const a=Math.random()*Math.PI*2; ax=Math.cos(a); ay=Math.sin(a); }
            const len=Math.hypot(ax,ay);
            s.vx=clamp(s.vx + ax/len*PUSH,-PUSH*2,PUSH*2);
            s.vy=clamp(s.vy + ay/len*PUSH*.45,-PUSH,PUSH);
            s.spin=clamp(s.spin + (ax>=0?1:-1)*18,-30,30);
            window.forestPondRipple?.(s.px,s.py,0.95);
        });
        return s;
    });
    function fits(s,x,y) {
        const inside=window.forestPondContains;
        if (!inside) return true;
        // Test the floating footprint, not the flower petals above the water.
        if (!inside(x,y)) return false;
        const rx=s.w*.45, ry=s.kind==="flower"?9:s.kind==="lotus"?8:s.h*.38;
        for(let k=0;k<8;k++) {
            const a=k*Math.PI/4;
            if(!inside(x+Math.cos(a)*rx,y+Math.sin(a)*ry)) return false;
        }
        return true;
    }
    function place(s,t) {
 const idleX = reduced.matches ? 0 : Math.sin(t*.45+s.i*1.9)*0.8;
const idleY = reduced.matches ? 0 : Math.cos(t*.55+s.i*2.2)*0.3;
        let x=s.x+s.dx+idleX, y=s.y+s.dy+idleY;
        if(!fits(s,x,y)) { x=s.x; y=s.y; s.dx=s.dy=s.vx=s.vy=0; }
        s.px=x; s.py=y;
        s.button.style.left=`${x/10}%`;
        s.button.style.top=`${y/563*100}%`;
        const a=reduced.matches?0:s.angle+Math.sin(t*.5+s.i)*.25;
        s.button.style.setProperty("--lily-angle",`${a}deg`);
    }
    let last=0, time=0, frame=0;
    function tick(now) {
        frame=0;
        if(document.hidden || reduced.matches) return;
        const dt=last?Math.min((now-last)/1000,.04):0; last=now; time+=dt;
        for(const s of states) {
            // Damped spring: inertia, water resistance, gradual settling.
            s.vx+=(-s.dx*3.6-s.vx*2.4)*dt;
            s.vy+=(-s.dy*3.6-s.vy*2.4)*dt;
            s.spin+=(-s.angle*6-s.spin*3)*dt;
            s.dx=clamp(s.dx+s.vx*dt,-MAX_DRIFT_X,MAX_DRIFT_X);
            s.dy=clamp(s.dy+s.vy*dt,-MAX_DRIFT_Y,MAX_DRIFT_Y);
            s.angle=clamp(s.angle+s.spin*dt,-ROTATION,ROTATION);
            place(s,time);
        }
        frame=requestAnimationFrame(tick);
    }
    function resume() {
        if(frame) cancelAnimationFrame(frame);
        frame=0;last=0;
        if(reduced.matches) for(const s of states) { s.dx=s.dy=s.vx=s.vy=s.angle=s.spin=0;place(s,0); }
        else if(!document.hidden) frame=requestAnimationFrame(tick);
    }
    states.forEach(s=>place(s,0));
    document.addEventListener("visibilitychange",resume);
    reduced.addEventListener("change",resume);
    resume();
})();
