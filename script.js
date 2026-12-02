// Magical cursor trail

let lastSparkle = 0;

document.addEventListener("pointermove", (event) => {

    if (event.pointerType !== "mouse") return;

    if (window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches) return;

    const now = performance.now();

    if (now - lastSparkle < 25) return;

    lastSparkle = now;

    const dust = document.createElement("span");

    dust.className = "fairy-dust";

    dust.style.left = `${event.clientX}px`;
    dust.style.top = `${event.clientY}px`;

    dust.style.setProperty(
        "--drift",
        `${Math.random() * 40 - 20}px`
    );

    document.body.appendChild(dust);

    setTimeout(() => dust.remove(), 1300);
});
// Living woodland fairy — gentle flight and overlapping video transitions
(() => {
    const fairy = document.getElementById('social-fairy');
    const popup = document.getElementById('social-popup');
    const viewport = document.getElementById('forest-viewport');
    if (!fairy || !popup || !viewport) return;

    const area = fairy.parentElement;
    const layers = [...fairy.querySelectorAll('video[data-clip]')];
    const clips = Object.fromEntries(layers.map(v => [v.dataset.clip, v]));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const FADE = 560; // milliseconds of overlapping clips
    const random = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const smooth = t => t * t * (3 - 2 * t);
    let active = null, generation = 0, mode = 'waiting';
    let direction = 1, nextDirection = 1, legs = 0;
    let x = 0, y = 0, vx = 0, vy = 0, path = null;
    let phaseStart = performance.now(), last = phaseStart, phaseReady = false;
    let idleUntil = 0, braking = 0;
    let started = false, failed = false;
    let interaction = false, focused = false;

    // The single source of truth for facing direction: 1 = right, -1 = left.
    const flyClip = () => direction === 1 ? 'flyRight' : 'flyLeft';
    const hoverClip = () => direction === 1 ? 'hoverRight' : 'hoverLeft';
    const greetClip = () => direction === 1 ? 'greetRight' : 'greetLeft';
    const turnClip = () => direction === 1 ? 'turnRightToLeft' : 'turnLeftToRight';

    // Coordinates stay in forest units, even when the scene is zoomed.
    function visibleBounds() {
        const a = area.getBoundingClientRect(), v = viewport.getBoundingClientRect();
        const sx = area.clientWidth / Math.max(a.width, 1);
        const sy = area.clientHeight / Math.max(a.height, 1);
        return { left: clamp((v.left - a.left)*sx, 0, area.clientWidth),
            right: clamp((v.right - a.left)*sx, 0, area.clientWidth),
            top: clamp((v.top - a.top)*sy, 0, area.clientHeight),
            bottom: clamp((v.bottom - a.top)*sy, 0, area.clientHeight) };
    }
  
function bounds() {

    const w = area.clientWidth;
    const h = area.clientHeight;

    const fw = fairy.offsetWidth;
    const fh = fairy.offsetHeight;

    let left = Math.min(
        w * .055,
        Math.max(0, w - fw)
    );

    const right = Math.max(
        left, w * .945 - fw
    );

    const top = Math.min(
        h * .20,
        Math.max(0, h - fh)
    );

    const bottom = Math.max(
        top,
        Math.min(h * .76 - fh, h - fh)
    );

    // Protect the messenger owl from overlapping
    // fairy flight paths.

    const owl = document.getElementById(
        "messenger-owl"
    );

    if (owl) {

        const owlRect = owl.getBoundingClientRect();
        const areaRect = area.getBoundingClientRect();

        const scale = w / Math.max(areaRect.width, 1);

        const owlRight =
            (owlRect.right - areaRect.left) * scale;

        // Extra breathing room around the owl
        const clearance = w * 0.015;

        left = Math.min(
            right,
            Math.max(left, owlRight + clearance)
        );

    }

    return { left, right, top, bottom };

}

    function place() {
        const b = bounds();
        x = clamp(x,b.left,b.right); y = clamp(y,b.top,b.bottom);
        fairy.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        if (!popup.hidden) positionPopup();
    }
    // Sign anchor measurements from the actual six flight/greeting/hover clips.
    // Each pair is the lower tip of the sign, in thousandths of the square video.
    // Samples are taken every 250 ms and interpolated at playback time.
    const signAnchors = {
        flyRight: [[725,509],[725,516],[728,525],[728,534],[734,538],[734,534],[738,531],[741,525],[747,519],[750,516],[753,512],[756,512],[756,516],[759,519],[759,522],[756,525],[756,525],[753,522],[750,516],[750,512],[744,506],[744,509],[741,516],[738,522],[738,534],[738,544],[738,553],[744,559],[756,559],[762,553],[769,547],[772,541],[772,538],[772,544],[766,550],[762,556],[750,559],[744,559],[738,550],[738,544],[738,531],[738,522],[741,512],[744,509],[747,509],[750,512],[753,519],[753,522],[756,525],[759,525],[759,522],[759,519],[756,516],[756,512],[750,512],[750,516],[747,522],[741,525],[738,531],[734,534],[731,538],[728,534],[728,525],[725,516]],
        flyLeft: [[262,528],[262,534],[262,538],[262,534],[259,528],[256,519],[256,509],[253,503],[253,500],[253,500],[253,506],[253,512],[253,528],[256,538],[256,553],[259,559],[262,562],[266,562],[269,556],[269,550],[266,541],[262,534],[256,528],[253,528],[253,531],[253,538],[256,550],[259,556],[262,559],[266,559],[266,553],[266,550],[262,544],[266,550],[266,556],[266,559],[262,559],[259,556],[253,547],[253,538],[253,531],[253,528],[259,528],[262,534],[269,544],[269,550],[269,559],[266,562],[262,562],[259,556],[256,547],[256,538],[253,525],[253,512],[253,503],[253,500],[253,500],[256,503],[256,512],[256,519],[259,531],[262,534],[262,538],[262,531]],
        greetRight: [[725,509],[728,519],[725,528],[719,528],[719,525],[719,519],[719,512],[716,509],[716,506],[712,506],[712,509],[712,516],[712,522],[716,522],[719,516],[722,509]],
        greetLeft: [[262,528],[241,531],[228,541],[225,556],[228,569],[244,572],[259,572],[259,566],[256,562],[259,559],[259,562],[262,569],[266,575],[272,572],[275,553],[272,534]],
        hoverRight: [[725,509],[725,503],[725,500],[725,497],[725,494],[725,494],[722,497],[719,503],[719,506],[716,512],[716,519],[716,522],[719,525],[722,525],[722,522],[725,516]],
        hoverLeft: [[262,528],[259,531],[256,538],[256,544],[262,553],[269,553],[272,553],[275,550],[272,547],[269,544],[269,547],[269,550],[266,550],[262,547],[259,538],[262,531],[262,522],[259,522],[256,522],[250,525],[250,528],[247,534],[247,541],[250,547],[253,550],[256,550],[259,550],[262,547],[266,544],[266,538],[266,531],[262,534],[262,544],[266,550],[269,550],[269,547],[269,547],[272,547],[275,547],[275,550],[272,553],[266,553],[259,547],[256,541],[259,531],[262,528]]
    };
    function signAnchor(video) {
        const right = reduced.matches || failed || !video || direction===1;
        const fallback = right ? [.725,.511] : [.262,.528];
        const samples = video && signAnchors[video.dataset.clip];
        if (!samples || failed || reduced.matches) return fallback;
        const frame = clamp((video.currentTime || 0)*4,0,samples.length-1);
        const i = Math.floor(frame), j = Math.min(i+1,samples.length-1), t=frame-i;
        return [(samples[i][0]*(1-t)+samples[j][0]*t)/1000,
            (samples[i][1]*(1-t)+samples[j][1]*t)/1000];
    }
    let shownAnchor = null, popupFairyWidth = 0, popupWidth = 0;
    function positionPopup() {
        const fw=fairy.offsetWidth, fh=fairy.offsetHeight;
        const anchor=signAnchor(active);
        if (!shownAnchor) shownAnchor=anchor.slice();
        else { // soften tiny shifts when the greeting crossfades into hover
            shownAnchor[0]+=(anchor[0]-shownAnchor[0])*.32;
            shownAnchor[1]+=(anchor[1]-shownAnchor[1])*.32;
        }
        if (fw!==popupFairyWidth || !popupWidth) {
            popupFairyWidth=fw;
            popup.style.setProperty('--plank-width', `${clamp(fw*.40,80,108)}px`);
            popup.style.setProperty('--plank-font', `${clamp(fw*.071,12.5,17)}px`);
            popup.style.setProperty('--plank-height', `${clamp(fw*.148,32,36)}px`);
            popupWidth=popup.offsetWidth;
        }
        // Stay directly underneath the held sign; never switch to a side popup.
        const px=x+fw*shownAnchor[0]-popupWidth/2;
        const py=y+fh*shownAnchor[1]+5;
        popup.style.transform=`translate3d(${px}px, ${py}px, 0)`;
    }
    function revealSocials() {
        shownAnchor=null;
        popupWidth=0;
        popup.hidden=false;
        positionPopup();
    }
    function stopAll() {
        generation++;
        for (const v of layers) { v.pause(); v.classList.remove('is-visible'); }
        active=null; fairy.classList.remove('video-ready');
    }
    function warm(key) {
        const v=clips[key];
        if (v && v.preload !== 'auto') v.preload='auto';
    }
    // Start the next clip before revealing it. Keep the previous frame/clip
    // visible until the incoming video has actually started decoding.
    async function show(key, loop) {
        const incoming=clips[key];
        if (reduced.matches || failed) return false;
        if (!incoming) {
            console.warn('Missing fairy clip:', key);
            failed=true; stopAll(); return false;
        }
        const token=++generation;
        if (incoming===active && loop && !incoming.paused) return true;
        incoming.loop=loop;
        incoming.preload='auto';
        try {
            incoming.currentTime=0;
            await incoming.play();
            if (incoming.requestVideoFrameCallback) {
                await new Promise(resolve => {
                    let id; const timer=setTimeout(() => { if(id!==undefined) incoming.cancelVideoFrameCallback?.(id); resolve(); },350);
                    id=incoming.requestVideoFrameCallback(() => {clearTimeout(timer);resolve();});
                });
            }
        } catch (err) {
            if (token===generation) {
                console.warn('Fairy video unavailable:',key,err);
                failed=true; stopAll();
            }
            return false;
        }
        if (token!==generation || reduced.matches || failed) {
            if (incoming!==active && !incoming.classList.contains('is-visible')) incoming.pause();
            return false;
        }
        const previous=active;
        // Incoming layer overlaps the previous one. Both have the same size.
        for (const v of layers) {
            if(v!==previous && v!==incoming) {v.classList.remove('is-visible');v.pause();}
        }
        incoming.style.zIndex='2';
        if (previous && previous!==incoming) previous.style.zIndex='1';
        incoming.classList.add('is-visible');
        fairy.classList.add('video-ready');
        active=incoming;
        if(previous && previous!==incoming) {
            previous.classList.remove('is-visible');
            setTimeout(() => {
                if (previous!==active && !previous.classList.contains('is-visible')) previous.pause();
            },FADE+80);
        }
        return true;
    }
    for (const video of layers) {
        video.addEventListener('error', () => {
            if(video===active) { failed=true; stopAll(); }
        });
    }
    let phaseToken=0;
    function enter(name,key,loop=true) {
        mode=name; phaseReady=false;
        const token=++phaseToken;
        const ready=() => {
            if(token!==phaseToken) return;
            phaseReady=true; phaseStart=performance.now();
            if(interaction && (name==='greet' || name==='socialHover') && popup.hidden) revealSocials();
        };
        if(reduced.matches || failed) {ready();return;}
        show(key,loop).then(ready);
    }
    // Do not change facing direction until the entire one-shot clip finishes.
    // The existing crossfade keeps its final frame visible as the next clip starts.
    function clipFinished(elapsed) {
        if (failed || !active) return elapsed >= 4200;
        return active.ended;
    }
    // Monotonic horizontal Bezier paths, with gentle vertical curvature.
    function makePath() {
        const b=bounds(), span=b.right-b.left, height=b.bottom-b.top;
        const available=direction>0?b.right-x:x-b.left;
        const distance=Math.min(available,random(span*.19,span*.37));
        if(distance<Math.min(35,span*.09) && span>60) return false;
        const endX=x+direction*Math.max(0,distance);
        const endY=clamp(y+random(-.23,.23)*height,b.top,b.bottom);
        const bend=random(-.18,.18)*height;
        const c1y=clamp(y+bend,b.top,b.bottom);
        const c2y=clamp(endY+bend*.65,b.top,b.bottom);
        const seconds=clamp(Math.hypot(endX-x,endY-y)/random(28,40),9,19);
        path={x0:x,y0:y,x1:x+(endX-x)*.30,y1:c1y,
            x2:x+(endX-x)*.70,y2:c2y,x3:endX,y3:endY,
            duration: seconds * 1000,
elapsed: 0,

speedMultiplier: 1,
targetSpeed: random(0.65, 1.55),
speedChangeIn: random(1500, 3500)
};
        return true;
    }
    function startFlight() {
        braking=0; vx=vy=0;
        if(!makePath()) {startTurn(-direction);return;}
        legs++;
        warm(turnClip());
        enter('flight',flyClip());
    }
    function startTurn(to) {
        if (to===direction) { startFlight(); return; }
        nextDirection=to; path=null; vx=vy=0;
        warm(to===1?'flyRight':'flyLeft');
        enter('turn',turnClip(),false);
    }
    function idle() {
        path=null; vx=vy=0;
        idleUntil=random(4500,8500);
        enter('idle',hoverClip());
    }
    function chooseNextLeg() {
        const b=bounds(), span=b.right-b.left;
        const remaining=direction>0?b.right-x:x-b.left;
        if(remaining<Math.min(75,span*.16) || legs>=2 || Math.random()<.45) {
            legs=0; startTurn(-direction);
        } else if(Math.random()<.40) idle();
        else startFlight();
    }
    function startGreeting() {
        warm(hoverClip());
        enter('greet',greetClip(),false);
    }
    function openSocials() {
        if(interaction) return;
        interaction=true;
        fairy.setAttribute('aria-expanded','true');
        path=null;
        // During a turn, wait for the real endpoint before greeting.
        if(mode==='turn' && !reduced.matches) {
            braking=0;
            warm(nextDirection===1?'greetRight':'greetLeft');
        } else {
            braking=550;
            if(!reduced.matches) startGreeting();
            else revealSocials();
        }
    }
    function closeSocials() {
        if(!interaction) return;
        interaction=false; popup.hidden=true; shownAnchor=null;
        fairy.setAttribute('aria-expanded','false');
        braking=0; vx=vy=0;
        // If a click queued a greeting during a turn, simply cancel the greeting.
        if(!reduced.matches && mode!=='turn') startFlight();
    }
    fairy.addEventListener('click',e=>{e.stopPropagation();interaction?closeSocials():openSocials();});
    fairy.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' ') {e.preventDefault(); interaction?closeSocials():openSocials();}
    });
    fairy.addEventListener('focus',()=>{focused=true;});
    fairy.addEventListener('blur',()=>{focused=false;});
    document.addEventListener('click',e=>{
        if(interaction&&!popup.contains(e.target)&&!fairy.contains(e.target)) closeSocials();
    });
    document.addEventListener('keydown',e=>{
        if(e.key==='Escape'&&interaction) {closeSocials();fairy.focus({preventScroll:true});}
    });
    function initialPosition() {
        const v=visibleBounds(), b=bounds();
        x=clamp(v.left+(v.right-v.left)*.34-fairy.offsetWidth*.5,b.left,b.right);
        y=clamp(v.top+(v.bottom-v.top)*.42-fairy.offsetHeight*.5,b.top,b.bottom);
        place();
    }
    function tick(now) {
        const dt=clamp(now-last,0,50); last=now;
        if (!started) {initialPosition();started=true;if(!reduced.matches) {interaction?startGreeting():startFlight();}}
        const elapsed=now-phaseStart;
        if (interaction && braking>0 && !reduced.matches) {
            const fraction=braking/550;
            x+=vx*dt*fraction; y+=vy*dt*fraction;
            braking=Math.max(0,braking-dt);
        }
        if (!document.hidden && !reduced.matches && phaseReady) {
            if (mode==='turn') {
                if(clipFinished(elapsed)) {
                    direction=nextDirection;
                    if(interaction) startGreeting();
                    else startFlight();
                }
            } else if (interaction) {
                if(mode==='greet' && clipFinished(elapsed)) {
                    enter('socialHover',hoverClip());
                }
                // Stay in this direction's hover loop until the menu closes.
            } else if (mode==='flight' && path && !(focused && fairy.matches(":focus-visible"))) {
                const oldX=x,oldY=y;
                // Randomly change fairy flight speed
path.speedChangeIn -= dt;

if (path.speedChangeIn <= 0) {

    path.targetSpeed = random(0.65, 1.55);

    path.speedChangeIn = random(1500, 3500);

}

// Smooth acceleration and deceleration
path.speedMultiplier +=
    (path.targetSpeed - path.speedMultiplier) *
    (1 - Math.exp(-dt / 850));

// Apply variable flight speed
path.elapsed += dt * path.speedMultiplier;
                const t=smooth(clamp(path.elapsed/path.duration,0,1)), u=1-t;
                x=u*u*u*path.x0+3*u*u*t*path.x1+3*u*t*t*path.x2+t*t*t*path.x3;
                y=u*u*u*path.y0+3*u*u*t*path.y1+3*u*t*t*path.y2+t*t*t*path.y3;
                vx=dt?(x-oldX)/dt:0; vy=dt?(y-oldY)/dt:0;
                if(path.elapsed>=path.duration) chooseNextLeg();
            } else if(mode==='idle' && elapsed>idleUntil && !(focused && fairy.matches(":focus-visible"))) chooseNextLeg();
        }
        place();
        requestAnimationFrame(tick);
    }
    // Fit/zoom changes can invalidate the old route; recalculate rather than jump.
    let lastWidth=area.clientWidth,lastHeight=area.clientHeight;
    new ResizeObserver(()=>{
        const w=area.clientWidth,h=area.clientHeight;
        if(w===lastWidth&&h===lastHeight) return;
        if(lastWidth&&lastHeight) {x*=w/lastWidth;y*=h/lastHeight;}
        lastWidth=w;lastHeight=h;place();
        if(!interaction&&!reduced.matches&&started&&mode==='flight') {if(!makePath()) startTurn(-direction);}
    }).observe(area);
    reduced.addEventListener('change',()=>{
        phaseToken++; stopAll(); path=null; braking=0; vx=vy=0;
        // The static fallback faces right, so restart consistently from that pose.
        direction=nextDirection=1; legs=0; mode='waiting'; phaseReady=false;
        if(!reduced.matches) {failed=false;interaction?enter('socialHover',hoverClip()):startFlight();}
        else if(interaction) revealSocials();
    });
    // Pause video decoding while the tab is hidden. Browser resumes the current clip.
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden) layers.forEach(v=>v.pause());
        else if(active&&!active.ended&&!reduced.matches) active.play().catch(()=>{});
    });
    requestAnimationFrame(tick);
})();

// Automatic enchanted forest day/night cycle

function updateForestLighting() {

    const hour = new Date().getHours();

    const isNight = hour >= 19 || hour < 6;

    document.documentElement.classList.toggle(
        "night-mode",
        isNight
    );
}

// Set lighting when the website opens
updateForestLighting();

// Check the visitor's local time every minute
setInterval(updateForestLighting, 60000);

// Ambient enchanted forest fireflies

function createFireflies() {

    const container = document.getElementById(
        "magical-particles"
    );

    if (!container) return;

    const fireflyCount = 45;

    for (let i = 0; i < fireflyCount; i++) {

        const firefly = document.createElement("span");

        firefly.className = "firefly";

        const size = 2 + Math.random() * 3;

        firefly.style.width = `${size}px`;
        firefly.style.height = `${size}px`;

        firefly.style.left = `${3 + Math.random() * 94}%`;
        firefly.style.top = `${5 + Math.random() * 90}%`;

        firefly.style.setProperty(
            "--duration",
            `${6 + Math.random() * 12}s`
        );

        firefly.style.setProperty(
            "--pulse",
            `${2 + Math.random() * 5}s`
        );

        firefly.style.setProperty(
            "--delay",
            `${-Math.random() * 15}s`
        );

        firefly.style.setProperty(
            "--drift-x",
            `${Math.random() * 100 - 50}px`
        );

        firefly.style.setProperty(
            "--drift-x2",
            `${Math.random() * 100 - 50}px`
        );

        firefly.style.setProperty(
            "--drift-y",
            `${Math.random() * 100 - 50}px`
        );

        container.appendChild(firefly);
    }
}

createFireflies();


// =================================
// DRAGGABLE AND ZOOMABLE FOREST
// =================================

const forestViewport =
    document.getElementById("forest-viewport");

const forestWorld =
    document.getElementById("enchanted-forest");

if (forestViewport && forestWorld) {


    let zoom = 1;
    let overview = false;

    const maxZoom = 3;
    const pointers = new Map();
    let pondGesture = false;
    const ambient =
        document.getElementById("forest-ambient");

    const ctx = ambient.getContext("2d");

    const day =
        document.getElementById("day-forest-video");

    const night =
        document.getElementById("night-forest-video");

    let ambientFrame = 0;

    // Calculate original forest dimensions
function getBaseWidth() {
    return Math.max(
        600,
        forestViewport.clientWidth * 1.04,
        forestViewport.clientHeight * 16 / 9 * 1.04
    );
}

    // Calculate the minimum zoom for each device

function getMinZoom() {
    return Math.max(
        forestViewport.clientWidth,
        forestViewport.clientHeight * 16 / 9
    ) / getBaseWidth();
}

    // Fill unused screen space using our videos

function paintAmbient() {
    ambient.hidden = true;
    ambientFrame = 0;
}

    // Resize the entire forest

    function setForestSize() {

        forestWorld.style.width =
            `${getBaseWidth() * Math.max(1, zoom)}px`;

        forestWorld.style.zoom =
            Math.min(1, zoom);

        const rect =
            forestWorld.getBoundingClientRect();

        ambient.hidden =
            rect.width >= forestViewport.clientWidth - 1 &&
            rect.height >= forestViewport.clientHeight - 1;

        if (!ambient.hidden && !ambientFrame) {
            paintAmbient();
        }
    }

    // Zoom towards a specific point

    function zoomForest(
        newZoom,
        x = forestViewport.clientWidth / 2,
        y = forestViewport.clientHeight / 2,
        targetX = x,
        targetY = y
    ) {

        const view =
            forestViewport.getBoundingClientRect();

        const old =
            forestWorld.getBoundingClientRect();

        const fx =
            (view.left + x - old.left) / old.width;

        const fy =
            (view.top + y - old.top) / old.height;

        zoom = Math.max(
            getMinZoom(),
            Math.min(maxZoom, newZoom)
        );

        overview =
            zoom <= getMinZoom() + 0.0001;

        setForestSize();

        const next =
            forestWorld.getBoundingClientRect();

        forestViewport.scrollLeft +=
            next.left + fx * next.width -
            view.left - targetX;

        forestViewport.scrollTop +=
            next.top + fy * next.height -
            view.top - targetY;
    }

    // Fit the entire forest on the screen

    function fitForestView() {

        overview = true;

        zoom = getMinZoom();

        setForestSize();

        forestViewport.scrollLeft = 0;
        forestViewport.scrollTop = 0;
    }

    // Return to the original left-aligned entrance

    function resetForestView() {

        overview = false;
        zoom = 1;

        setForestSize();

        forestViewport.scrollLeft = 0;

        forestViewport.scrollTop = Math.max(
            0,
            forestWorld.getBoundingClientRect().height * 0.62 -
            forestViewport.clientHeight * 0.55
        );
    }


    // Convert pointer position to viewport coordinates

    function pointerPosition(event) {

        const rect =
            forestViewport.getBoundingClientRect();

        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
        };
    }

    // Begin dragging or pinching

    forestViewport.addEventListener(
        "pointerdown", event => {

        if (event.button !== 0) return;

        if (pointers.size >= 2) return;

        if (!event.target.closest(
            "#enchanted-forest"
        )) return;

        // Preserve existing clickable objects

        if (event.target.closest(
            "a, button, summary, details, input, " +
            "textarea, select, [role='button']"
        )) return;

        event.preventDefault();
    // Distinguish pond interaction from forest dragging

    if (pointers.size === 0) {

        pondGesture = Boolean(
            window.forestPondPoint?.(event)
        );

    } else {

        // Allow two-finger pinch zoom

        pondGesture = false;

    }
        pointers.set(
            event.pointerId,
            pointerPosition(event)
        );

        forestViewport.setPointerCapture(
            event.pointerId
        );

        forestViewport.classList.add(
            "is-dragging"
        );
    });

    // Drag with one finger or mouse
    // Pinch with two fingers

    forestViewport.addEventListener(
        "pointermove", event => {

        if (!pointers.has(event.pointerId)) return;

        const previous =
            Array.from(pointers.values());

        pointers.set(
            event.pointerId,
            pointerPosition(event)
        );

        const current =
            Array.from(pointers.values());
// Single-pointer dragging

if (current.length === 1) {

    // Let visitors play with the pond
    // without moving the entire forest

    if (pondGesture) return;

            forestViewport.scrollLeft -=
                current[0].x - previous[0].x;

            forestViewport.scrollTop -=
                current[0].y - previous[0].y;
        }

        // Two-finger pinch zoom

        if (current.length === 2) {

            const oldDistance = Math.hypot(
                previous[1].x - previous[0].x,
                previous[1].y - previous[0].y
            );

            const newDistance = Math.hypot(
                current[1].x - current[0].x,
                current[1].y - current[0].y
            );

            if (oldDistance < 1) return;

            const oldMidX =
                (previous[0].x + previous[1].x) / 2;

            const oldMidY =
                (previous[0].y + previous[1].y) / 2;

            const newMidX =
                (current[0].x + current[1].x) / 2;

            const newMidY =
                (current[0].y + current[1].y) / 2;

            zoomForest(
                zoom * newDistance / oldDistance,
                oldMidX,
                oldMidY,
                newMidX,
                newMidY
            );
        }
    });

    // Stop dragging

    function stopForestDrag(event) {

        pointers.delete(event.pointerId);

        if (pointers.size === 0) {
            forestViewport.classList.remove(
                "is-dragging"
            );
        }
    }

    forestViewport.addEventListener(
        "pointerup", stopForestDrag
    );

    forestViewport.addEventListener(
        "pointercancel", stopForestDrag
    );

    forestViewport.addEventListener(
        "lostpointercapture", stopForestDrag
    );

    // Desktop zoom towards mouse position

    forestViewport.addEventListener(
        "wheel", event => {

        // Normal scrolling remains available

        if (!event.ctrlKey) return;

        event.preventDefault();

        const point = pointerPosition(event);

        const factor =
            Math.exp(-event.deltaY * 0.002);

        zoomForest(
            zoom * factor,
            point.x,
            point.y
        );

    }, { passive: false });

    // Zoom control buttons

    document.getElementById("forest-zoom-in")
        ?.addEventListener("click", () => {
            zoomForest(zoom * 1.25);
        });

    document.getElementById("forest-zoom-out")
        ?.addEventListener("click", () => {
            zoomForest(zoom / 1.25);
        });
    document.getElementById("forest-fit-all")
    ?.addEventListener("click", fitForestView);
    document.getElementById("forest-reset")
        ?.addEventListener("click", resetForestView);

    // Adjust when screen dimensions change

    window.addEventListener("resize", () => {

    if (overview) {
        fitForestView();
    } else {
        zoomForest(zoom);
    }

    });

    // Start at the wooden sign

    resetForestView();
}

// =================================
// LIVING MESSENGER OWL
// =================================

// =================================
// LIVING MESSENGER OWL — 3 ANIMATIONS
// =================================

(() => {

    const stand = document.getElementById("owl-stand");
    const headturn = document.getElementById("owl-headturn");
    const headspin = document.getElementById("owl-full-headspin");

    if (!stand || !headturn || !headspin) return;

    let completedLoops = 0;

    // BEHAVIOUR SETTINGS
    const MIN_IDLE_LOOPS = 2;
    const MAX_IDLE_LOOPS = 4;
    const FULL_SPIN_CHANCE = 0.30;

    function randomLoopCount() {
        return Math.floor(
            Math.random() *
            (MAX_IDLE_LOOPS - MIN_IDLE_LOOPS + 1)
        ) + MIN_IDLE_LOOPS;
    }

    let targetLoops = randomLoopCount();

    // Randomly select an expressive animation
    function chooseAnimation() {

        return Math.random() < FULL_SPIN_CHANCE
            ? headspin
            : headturn;

    }

    // Smooth transition between animations
    async function playOwlAnimation(next, previous) {

        try {

            next.currentTime = 0;

            await next.play();

            next.classList.add("is-active");

            if (previous !== next) {
                previous.classList.remove("is-active");
                previous.pause();
            }

            return true;

        } catch (error) {

            console.warn("Owl animation unavailable:", error);

            return false;

        }

    }

    // Standing animation finishes
    stand.addEventListener("ended", async () => {

        completedLoops++;

        if (completedLoops >= targetLoops) {

            const nextAnimation = chooseAnimation();

            const started = await playOwlAnimation(
                nextAnimation,
                stand
            );

            if (!started) {
                completedLoops = 0;
                targetLoops = randomLoopCount();
                await playOwlAnimation(stand, stand);
            }

        } else {

            await playOwlAnimation(stand, stand);

        }

    });

    // Return to standing after any special animation
    async function returnToStanding(previous) {

        completedLoops = 0;
        targetLoops = randomLoopCount();

        await playOwlAnimation(stand, previous);

    }

    headturn.addEventListener("ended", () => {
        returnToStanding(headturn);
    });

    headspin.addEventListener("ended", () => {
        returnToStanding(headspin);
    });

    // Start the owl
    stand.play().catch(() => {});

})();

// =================================
// INTERACTIVE ENCHANTED POND
// =================================
