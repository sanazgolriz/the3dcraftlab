/* The 3D Craft Lab — local, night-only cottage lighting. */
(() => {
    'use strict';
    const LANTERN_INTENSITY = 1.0; // 0 = original artwork; 1 = full flicker
    const WINDOW_INTENSITY = 1.0;
    const LANTERN_SPEED = 1.0;     // smaller = slower
    const WINDOW_SPEED = 1.0;

    const background = document.getElementById('forest-background');
    if (!background || document.getElementById('cottage-night-lights')) return;

    // Measured on the supplied artwork at reference size 1648 x 928.
    // x/y = light centre; w/h = soft mask coverage, not screen pixels.
    // Every value is converted into world-relative percentages.
    const W = 1648, H = 928;
    const LIGHTS = [
        {name:'upper-left-window', kind:'window', x:642, y:258, w:78, h:82, period:8.3},
        {name:'upper-right-window',kind:'window', x:922, y:220, w:76, h:84, period:10.1},
        {name:'main-window',       kind:'window', x:623, y:404, w:124,h:120,period:9.4},
        {name:'right-window',      kind:'window', x:1068,y:420, w:65, h:88, period:7.7},
        {name:'left-wall-lantern', kind:'lantern',x:527, y:400, w:66, h:77, period:3.9},
        {name:'door-left-lantern', kind:'lantern',x:734, y:389, w:76, h:82, period:4.8},
        {name:'door-right-lantern',kind:'lantern',x:1038,y:390, w:51, h:70, period:3.6},
        {name:'right-wall-lantern',kind:'lantern',x:1118,y:402, w:63, h:73, period:5.1},
        {name:'waterfall-lantern', kind:'lantern',x:397, y:330, w:38, h:44, period:4.4},
        {name:'distant-path-lamp', kind:'lantern',x:1407,y:359, w:25, h:25, period:5.8},
        {name:'middle-path-lamp',  kind:'lantern',x:1468,y:356, w:49, h:52, period:4.6},
        {name:'foreground-lamp',   kind:'lantern',x:1542,y:419, w:79, h:75, period:3.7}
    ];
    const layer = document.createElement('div');
    layer.id = 'cottage-night-lights';
    layer.setAttribute('aria-hidden','true');
    // Reuse the exact image chosen by the existing night layer (including its URL).
    const nightImage = getComputedStyle(background,'::before').backgroundImage;
    if (nightImage && nightImage !== 'none') layer.style.setProperty('--cottage-night-image',nightImage);
    const clamp = x => Math.max(0,Math.min(1,x));
    const pct = x => `${x.toFixed(8)}%`;
    for (const [i,light] of LIGHTS.entries()) {
        const {x,y,w,h,kind,period,name} = light;
        const left=x-w/2, top=y-h/2;
        const lantern=kind==='lantern';
        const intensity=clamp(lantern?LANTERN_INTENSITY:WINDOW_INTENSITY);
        const speed=Math.max(.05,lantern?LANTERN_SPEED:WINDOW_SPEED);
        const patch=document.createElement('div');
        patch.className=`cottage-light ${kind}`;
        patch.dataset.light=name;
        // Fit the entire background inside the small patch at the same scale
        // as #forest-background, then offset it to exactly the original pixels.
        patch.style.left=pct(left/W*100);
        patch.style.top=pct(top/H*100);
        patch.style.width=pct(w/W*100);
        patch.style.height=pct(h/H*100);
        patch.style.backgroundSize=`${pct(W/w*100)} ${pct(H/h*100)}`;
        patch.style.backgroundPosition=`${pct(left/(W-w)*100)} ${pct(top/(H-h)*100)}`;
        patch.style.setProperty('--light-period',`${period/speed}s`);
        patch.style.setProperty('--light-delay',`${-period*((i*.61803398875+.19)%1)/speed}s`);
        patch.style.setProperty('--dim',String(1-(lantern?.31:.14)*intensity));
        patch.style.setProperty('--soft-dim',String(1-(lantern?.13:.065)*intensity));
        patch.style.setProperty('--warm',String(1+(lantern?.09:.045)*intensity));
        patch.style.setProperty('--bright',String(1+(lantern?.20:.10)*intensity));
        layer.appendChild(patch);
    }
    background.appendChild(layer);
    const sync=()=>layer.classList.toggle('is-paused',document.hidden);
    document.addEventListener('visibilitychange',sync);
    sync();
})();
