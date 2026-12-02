/* The 3D Craft Lab — a gentle breeze through the existing artwork. */
(() => {
    'use strict';
    const background = document.getElementById('forest-background');
    if (!background || document.getElementById('forest-breeze')) return;

    // CUSTOMIZE: 1 = recommended, 0 = disabled. Speed changes both motions.
    const LEAF_SWAY = 1.0;
    const SIGN_WOBBLE = 1.0;
    const BREEZE_SPEED = 1.0;
    const MAX_FPS = 30;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    canvas.id = 'forest-breeze';
    canvas.setAttribute('aria-hidden','true');
    // Same z-index as the night artwork; below stars, clouds, and characters.
    background.insertBefore(canvas, background.querySelector('#forest-night-stars') || null);
    let gl, program, uniforms, ready = false, frame = 0, last = 0, time = 0, generation = 0;
    const crop = .65;
    const vertex = `attribute vec2 a; varying vec2 v;
        void main(){gl_Position=vec4(a,0.,1.);v=vec2((a.x+1.)*.5,(1.-a.y)*.5);}`;
    const fragment = `precision highp float;
        varying vec2 v;
        uniform sampler2D dayArt, nightArt;
        uniform float night, t, leaves, signStrength;
        const vec2 world=vec2(1000.,563.);
        float oval(vec2 p,vec2 center,vec2 radius){
            return 1.-smoothstep(.42,1.,length((p-center)/radius));
        }
        vec2 texcoord(vec2 p){return clamp(p/world/vec2(1.,.65),vec2(.0001),vec2(.9999));}
        vec3 art(vec2 p){vec2 u=texcoord(p);return mix(texture2D(dayArt,u).rgb,texture2D(nightArt,u).rgb,night);}
        void main(){
            vec2 p=v*world*vec2(1.,.65);
            // Soft, overlapping regions around selected leafy clusters. Avoid the sunlight shafts,
            // the cottage roof, the sky opening, the path, and the owl's perch.
            float a=max(oval(p,vec2(47.,24.),vec2(76.,42.)),oval(p,vec2(42.,142.),vec2(39.,68.)));
            float b=max(oval(p,vec2(323.,8.),vec2(78.,38.)),oval(p,vec2(423.,22.),vec2(88.,43.)));
            float c=max(oval(p,vec2(565.,10.),vec2(65.,31.)),oval(p,vec2(754.,14.),vec2(81.,38.)));
            float d=max(oval(p,vec2(858.,55.),vec2(80.,46.)),oval(p,vec2(944.,67.),vec2(57.,62.)));
            float e=max(oval(p,vec2(740.,97.),vec2(63.,46.)),oval(p,vec2(909.,151.),vec2(61.,47.)));
            float zone=max(max(a,b),max(max(c,d),e));
            float leafAlpha=0.;vec2 shift=vec2(0.);
            if(zone>.001 && leaves>.001){
                vec3 day=texture2D(dayArt,texcoord(p)).rgb;
                // Prefer green foliage (including yellow-green highlights) over branches and sky.
                float green=smoothstep(.015,.135,day.g-day.b)*smoothstep(-.055,.055,day.g-day.r);
                float gust=.72+.28*sin(t*.57+sin(t*.29));
                float phase=p.x*.037+p.y*.047;
                vec2 wave=vec2(sin(t*1.15+phase)+.33*sin(t*2.27-p.y*.056),
                    .62*cos(t*.95+phase*.88)+.22*sin(t*1.85+p.x*.043));
                leafAlpha=zone*green;
                shift=wave*1.65*leaves*gust*leafAlpha;
            }
            // The board is painted into the scene. Warp a narrowly feathered region around
            // its outline, pivoting between the mounting bolts; do not move its post.
            float signMask=smoothstep(117.,133.,p.x)*(1.-smoothstep(303.,317.,p.x))
                *smoothstep(283.,296.,p.y)*(1.-smoothstep(350.,362.,p.y));
            // Anchor the post above and below the board and taper around the arrow tip.
            float arrowTop=mix(289.,322.,clamp((p.x-257.)/49.,0.,1.));
            float arrowBottom=mix(357.,322.,clamp((p.x-257.)/49.,0.,1.));
            signMask*=smoothstep(arrowTop-9.,arrowTop+2.,p.y)*(1.-smoothstep(arrowBottom-2.,arrowBottom+9.,p.y));
            float signAlpha=signMask*step(.001,signStrength);
            if(signAlpha>.001){
                float angle=(.0125*sin(t*.98)+.0035*sin(t*1.89+.8))*signStrength;
                vec2 q=p-vec2(189.,322.);
                float s=sin(angle),co=cos(angle);
                vec2 rotated=vec2(co*q.x+s*q.y,-s*q.x+co*q.y);
                shift+=(rotated-q)*signMask;
            }
            float alpha=max(leafAlpha,signAlpha);
            if(alpha<.003){gl_FragColor=vec4(0.);return;}
            // Only composite affected pixels. The existing picture remains visible elsewhere.
            gl_FragColor=vec4(art(p+shift),smoothstep(0.,.62,alpha));
        }`;
    // CSS fallback for browsers which cannot create another WebGL context.
    // Masked patches stay in the same forest coordinate system; only their art moves.
    function fallback(){
        if(document.getElementById('forest-breeze-fallback'))return;
        const layer=document.createElement('div');layer.id='forest-breeze-fallback';
        layer.setAttribute('aria-hidden','true');
        const day=getComputedStyle(background).backgroundImage;
        const night=getComputedStyle(background,'::before').backgroundImage;
        const regions=[
            [5,4,12,12,9], [4.2,25,7.5,20,11],
            [32,2,13,9,8.5], [42,3.8,14,11,12],
            [56.5,1.8,11,7,9.7], [75.4,2.5,13,9,10.2],
            [85.8,9.8,13,13,11.4], [94.4,12,10,17,8.9],
            [74,17.2,11,12,13], [90.9,26.8,10,12,10.8],
            [21.7,57.3,20.5,14,8.4,'sign']
        ];
        for(const [i,[x,y,w,h,period,type]] of regions.entries()){
            const strength=type==='sign'?SIGN_WOBBLE:LEAF_SWAY;
            if(strength<=0)continue;
            const left=x-w/2,top=y-h/2;
            const patch=document.createElement('div');patch.className='breeze-patch'+(type?' breeze-sign':'');
            Object.assign(patch.style,{left:left+'%',top:top+'%',width:w+'%',height:h+'%'});
            const moving=document.createElement('div');moving.className='breeze-moving-art';
            moving.style.setProperty('--breeze-period',(period/Math.max(.05,BREEZE_SPEED))+'s');
            moving.style.setProperty('--breeze-delay',(-period*((i*.618+.23)%1)/Math.max(.05,BREEZE_SPEED))+'s');
            moving.style.setProperty('--breeze-x',(1.05*Math.min(2,strength))+'%');
            moving.style.setProperty('--breeze-y',(.65*Math.min(2,strength))+'%');
            moving.style.setProperty('--breeze-angle',(.76*Math.min(2,strength))+'deg');
            for(const [name,image] of [['day',day],['night',night]]){
                const art=document.createElement('div');art.className='breeze-copy breeze-'+name;
                art.style.backgroundImage=image;
                art.style.backgroundSize=`${10000/w}% ${10000/h}%`;
                art.style.backgroundPosition=`${left/(100-w)*100}% ${top/(100-h)*100}%`;
                moving.appendChild(art);
            }
            patch.appendChild(moving);layer.appendChild(patch);
        }
        background.insertBefore(layer,background.querySelector('#forest-night-stars')||null);
        const pause=()=>layer.classList.toggle('is-paused',document.hidden||reduced.matches);
        document.addEventListener('visibilitychange',pause);reduced.addEventListener('change',pause);pause();
    }
    function compile(type, source) {
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        return shader;
    }
    function url(pseudo) {
        const value=getComputedStyle(background,pseudo).backgroundImage;
        const matches=[...value.matchAll(/url\(["']?(.*?)["']?\)/g)];
        if(!matches.length)throw Error('Missing forest artwork: '+value);
        return matches[matches.length-1][1];
    }
    function load(src) {return new Promise((resolve,reject)=>{
        const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Cannot load '+src));img.src=src;
    });}
    function texture(unit,img) {
        // Upload only the upper 65% (sign and canopy), reducing GPU memory.
        const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),3840);
        const srcHeight=img.naturalHeight*crop;
        const scale=Math.min(1,limit/img.naturalWidth,limit/srcHeight);
        const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));
        c.height=Math.max(1,Math.round(srcHeight*scale));
        c.getContext('2d').drawImage(img,0,0,img.naturalWidth,srcHeight,0,0,c.width,c.height);
        const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
        c.width=c.height=1;
    }
    function draw() {
        if(!ready)return;
        const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
        const cap=matchMedia('(pointer: coarse)').matches?1800:3000;
        const scale=Math.min(devicePixelRatio||1,1.5,cap/r.width,Math.sqrt(2200000/(r.width*r.height)));
        const w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        gl.viewport(0,0,w,h);
        const mix=parseFloat(getComputedStyle(background,'::before').opacity);
        gl.uniform1f(uniforms.night,Number.isFinite(mix)?mix:Number(document.documentElement.classList.contains('night-mode')));
        gl.uniform1f(uniforms.t,time*BREEZE_SPEED);
        gl.uniform1f(uniforms.leaves,Math.max(0,Math.min(2,LEAF_SWAY)));
        gl.uniform1f(uniforms.signStrength,Math.max(0,Math.min(2,SIGN_WOBBLE)));
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        canvas.style.visibility='visible';
    }
    function tick(now) {
        frame=0;if(!ready||document.hidden||reduced.matches)return;
        if(!last||now-last>=1000/MAX_FPS-1){
            time+=last?Math.min((now-last)/1000,.1):0;last=now;draw();
        }
        frame=requestAnimationFrame(tick);
    }
    function sync(){
        if(frame)cancelAnimationFrame(frame);frame=0;last=0;
        if(ready&&!document.hidden&&!reduced.matches){frame=requestAnimationFrame(tick);}
        else if(reduced.matches||!ready)canvas.style.visibility='hidden';
    }
    async function start(){
        const token=++generation;ready=false;sync();
        try{
            gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false});
            if(!gl)throw Error('WebGL unavailable');
            const [day,night]=await Promise.all([load(url(null)),load(url('::before'))]);
            if(token!==generation||gl.isContextLost())return;
            program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
            gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
            if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
            gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
            const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
            texture(0,day);texture(1,night);
            uniforms=Object.fromEntries(['dayArt','nightArt','night','t','leaves','signStrength'].map(k=>[k,gl.getUniformLocation(program,k)]));
            gl.uniform1i(uniforms.dayArt,0);gl.uniform1i(uniforms.nightArt,1);ready=true;document.getElementById('forest-breeze-fallback')?.remove();sync();
        }catch(e){ready=false;sync();console.warn('Forest breeze: using lightweight CSS fallback',e);fallback();}
    }
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();generation++;ready=false;sync();fallback();});
    canvas.addEventListener('webglcontextrestored',start);
    document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',()=>{
        if(!reduced.matches&&!ready)start();else sync();
    });
    if(!reduced.matches)start();
})();
