// The 3D Craft Lab — living pond (from pond-test.html)
(() => {
    "use strict";
    const world = document.getElementById("enchanted-forest");
    const viewport = document.getElementById("forest-viewport");
    const background = document.getElementById("forest-background");
    if (!world || !viewport || !background || document.getElementById("living-pond")) return;

    const REFRACTION = 1.0;
    const SHIMMER = 0.8;
    const MAX = 20;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const canvas = document.createElement("canvas");
    canvas.id = "living-pond";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.visibility = "hidden";
    background.appendChild(canvas);

    // Preserve the shoreline; the lilies now float independently.
    const path = "M 321 389 Q 345 377 380 372 Q 432 365 475 359 Q 552 351 640 350 Q 675 348 704 355 Q 754 358 803 370 Q 852 373 900 382 Q 927 384 933 399 L 933 420 Q 915 421 901 429 Q 890 440 855 452 Q 836 468 819 479 Q 801 491 783 513 Q 765 527 716 530 Q 691 527 673 515 Q 645 507 610 508 Q 587 511 568 512 Q 544 500 511 493 Q 484 479 461 475 Q 431 474 409 482 Q 385 466 360 458 Q 335 447 320 429 Q 309 409 321 389 Z";
    const shape = new Path2D(path);
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = 1000; maskCanvas.height = 563;
    const mc = maskCanvas.getContext("2d");
    mc.fillStyle = "black"; mc.fillRect(0,0,1000,563);
    mc.fillStyle = "white"; mc.fill(shape,"evenodd");
    const softMask = document.createElement("canvas");
    softMask.width = 1000; softMask.height = 563;
    const sm = softMask.getContext("2d");
    sm.fillStyle = "black"; sm.fillRect(0,0,1000,563);
    sm.filter = "blur(1.6px)"; sm.drawImage(maskCanvas,0,0);

    const vs = `attribute vec2 a; varying vec2 v; void main(){gl_Position=vec4(a,0.,1.);v=vec2(.30,.60)+vec2((a.x+1.)*.5,(1.-a.y)*.5)*vec2(.65,.36);}`;
    const fs = `precision mediump float; varying vec2 v; uniform sampler2D dayArt; uniform sampler2D nightArt; uniform float nightMix; uniform sampler2D mask; uniform sampler2D fishArt; uniform float time; uniform float strength; uniform float shine; uniform vec4 waves[20];
vec3 artwork(vec2 uv){vec3 base=mix(texture2D(dayArt,uv).rgb,texture2D(nightArt,uv).rgb,nightMix);vec4 fish=texture2D(fishArt,clamp((uv-vec2(.30,.60))/vec2(.65,.36),0.,1.));return mix(base,fish.rgb,fish.a);}
void main(){float m=texture2D(mask,v).r;if(m<.015){gl_FragColor=vec4(0.);return;}
vec2 p=v*vec2(1000.,563.);vec2 off=vec2(0.);float spec=0.;float shade=0.;
// Gentle ambient movement of the existing painted water.
off+=vec2(sin(p.y*.17+time*1.4)*.75+sin(p.x*.044+p.y*.11-time*1.1)*.6,sin(p.x*.065+p.y*.08+time*.9)*.48);
for(int i=0;i<20;i++){vec4 w=waves[i];if(w.w<=0.)continue;float age=w.z;vec2 d=(p-w.xy)*vec2(1.,2.45);float r=length(d);vec2 n=d/max(r,.1);float front=r-age*94.;float envelope=exp(-(front/23.)*(front/23.))*exp(-age*1.12)*w.w;float phase=front*.36;float slope=cos(phase)*envelope;off+=vec2(n.x,n.y*.46)*slope*5.5;
// directional specular light, broken by small moving surface variations
float direction=max(0.,dot(n,normalize(vec2(-.68,-.73))));float breakup=.55+.45*sin(p.x*.13+p.y*.26+time*4.+float(i)*1.8);float crest=pow(max(0.,slope),2.0);spec+=crest*pow(direction,.85)*breakup;shade+=max(0.,-slope)*.025;}
vec2 uv=v+off*strength/vec2(1000.,563.)*m;uv=clamp(uv,vec2(.001),vec2(.999));float safe=texture2D(mask,uv).r;vec3 refracted=artwork(mix(v,uv,smoothstep(.15,.85,safe)));
vec3 water=refracted*(1.-min(shade,.12)*strength)+vec3(.68,.88,.83)*min(spec*.13*shine,.21);gl_FragColor=vec4(water,m);}`;
    let gl, program, fishTexture, loc = {}, ready = false, frameId = 0;
    let waves = [], clock = 0, lastFrame = 0, last = null, held = null;
    const pointers = new Set();
    let lastWidth = 0, lastHeight = 0;
    const waveData = new Float32Array(MAX*4);

    function compile(type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,src); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        return shader;
    }
    function texture(unit, source) {
        gl.activeTexture(gl.TEXTURE0+unit);
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
        return t;
    }
    function loadImage(url) {
        return new Promise((resolve,reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(Error("Could not load pond artwork: " + url));
            img.src = url;
        });
    }
    function backgroundUrl(pseudo) {
        const value = getComputedStyle(background,pseudo).backgroundImage;
        const match = value.match(/url\(["']?(.*?)["']?\)/);
        if (!match) throw Error("Forest image URL missing: " + value);
        return match[1];
    }
    function fitTexture(img) {
        const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        if (img.width <= limit && img.height <= limit) return img;
        const c = document.createElement("canvas");
        const k = Math.min(limit/img.width,limit/img.height);
        c.width = Math.floor(img.width*k); c.height = Math.floor(img.height*k);
        c.getContext("2d").drawImage(img,0,0,c.width,c.height); return c;
    }
    function resize() {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        // Limit GPU rendering size, not the resolution of the original forest art.
        const scale = Math.min(devicePixelRatio || 1,1.5,1040/r.width);
        const w = Math.max(1,Math.round(r.width*scale));
        const h = Math.max(1,Math.round(r.height*scale));
        if (w !== lastWidth || h !== lastHeight) {
            canvas.width=w; canvas.height=h; gl.viewport(0,0,w,h);
            lastWidth=w; lastHeight=h;
        }
        return true;
    }
    function draw() {
        if (!ready || !resize()) return;
        const nightOpacity = parseFloat(getComputedStyle(background,"::before").opacity);
        const night = Number.isFinite(nightOpacity) ? nightOpacity : Number(document.documentElement.classList.contains("night-mode"));
        // Composite the animated fish BEFORE refraction so the same water waves bend them.
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D,fishTexture);
        if(window.forestFishCanvas) {
            gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,window.forestFishCanvas);
        }
        waveData.fill(0);
        waves.forEach((w,i) => waveData.set([w.x,w.y,clock-w.t,w.a],i*4));
        gl.uniform4fv(loc["waves[0]"],waveData);
        gl.uniform1f(loc.time,clock%300);
        gl.uniform1f(loc.strength,REFRACTION);
        gl.uniform1f(loc.shine,SHIMMER*(1-.1*night));
        gl.uniform1f(loc.nightMix,night);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    function tick(now) {
        frameId = 0;
        if (!ready || motion.matches || document.hidden) { lastFrame=0; return; }
        const dt = lastFrame ? Math.min((now-lastFrame)/1000,.05) : 0;
        lastFrame=now; clock+=dt;
        waves=waves.filter(w=>clock-w.t<1.9);
        draw(); frameId=requestAnimationFrame(tick);
    }
    function resume() {
        const show = ready && !motion.matches;
        canvas.style.visibility = show ? "visible" : "hidden";
        window.forestPondFishComposited = show;
        if(window.forestFishCanvas) window.forestFishCanvas.style.visibility = show ? "hidden" : "visible";
        if (frameId) cancelAnimationFrame(frameId);
        frameId=0; lastFrame=0;
        if (show && !document.hidden) frameId=requestAnimationFrame(tick);
    }
    function point(e) {
        if (!ready || motion.matches) return null;
        const r = world.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        const x=(e.clientX-r.left)*1000/r.width, y=(e.clientY-r.top)*563/r.height;
        return mc.isPointInPath(shape,x,y,"evenodd") ? {x,y} : null;
    }
    // Existing forest navigation calls this to distinguish water from land.
    window.forestPondPoint = point;
    function emit(p,a) {
        if (!p || !ready || motion.matches || !mc.isPointInPath(shape,p.x,p.y,"evenodd")) return;
        waves.push({...p,a,t:clock}); if(waves.length>MAX)waves.shift();
    }
    // Shared world coordinates for floating objects (1000 x 563).
    window.forestPondContains = (x, y) => mc.isPointInPath(shape, x, y, "evenodd");
    window.forestPondRipple = (x, y, strength = 0.85) => emit({x,y}, strength);
    const controls = "a, button, summary, details, input, textarea, select, [role='button']";
    viewport.addEventListener("pointerdown",e=>{
        if (e.button!==0 || !e.target.closest("#enchanted-forest")) return;
        pointers.add(e.pointerId);
        if (pointers.size!==1) {held=null;last=null;return;}
        if (e.target.closest(controls)) return;
        const p=point(e); if(!p)return;
        held=e.pointerId; last={...p,t:performance.now()}; emit(p,1.25);
    },true);
    viewport.addEventListener("pointermove",e=>{
        if(e.pointerId!==held || pointers.size!==1)return;
        const p=point(e); if(!p){last=null;return;}
        const now=performance.now(); if(!last){last={...p,t:now};return;}
        const d=Math.hypot(p.x-last.x,p.y-last.y);
        if(d<5 || now-last.t<35)return;
        const count=Math.min(3,Math.max(1,Math.floor(d/9)));
        for(let i=1;i<=count;i++)emit({x:last.x+(p.x-last.x)*i/count,y:last.y+(p.y-last.y)*i/count},.58);
        last={...p,t:now};
    },true);
    function release(e){pointers.delete(e.pointerId);if(e.pointerId===held){held=null;last=null;}}
    for(const event of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(event,release,true);
    document.addEventListener("visibilitychange",()=>{if(document.hidden){held=null;last=null;pointers.clear();}resume();});
    motion.addEventListener("change",resume);
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();ready=false;resume();});
    canvas.addEventListener("webglcontextrestored",()=>start());

    async function start() {
        try {
            gl=canvas.getContext("webgl",{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:false});
            if(!gl)throw Error("WebGL unavailable");
            const [day,night]=await Promise.all([loadImage(backgroundUrl(null)),loadImage(backgroundUrl("::before"))]);
            if(gl.isContextLost())return;
            program=gl.createProgram();
            gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));
            gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));
            gl.linkProgram(program);
            if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
            gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
            const a=gl.getAttribLocation(program,"a");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
            texture(0,fitTexture(day));texture(1,fitTexture(night));texture(2,softMask);
            const emptyFish = document.createElement("canvas");
            emptyFish.width=650; emptyFish.height=203;
            fishTexture=texture(3,emptyFish);
            for(const n of ["dayArt","nightArt","mask","fishArt","time","strength","shine","nightMix","waves[0]"])loc[n]=gl.getUniformLocation(program,n);
            gl.uniform1i(loc.dayArt,0);gl.uniform1i(loc.nightArt,1);gl.uniform1i(loc.mask,2);gl.uniform1i(loc.fishArt,3);
            lastWidth=lastHeight=0;ready=true;waves=[];resume();
        } catch(e){ready=false;resume();console.warn("Living pond: static forest fallback",e);}
    }
    start();
})();
