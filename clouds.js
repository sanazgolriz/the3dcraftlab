/* The 3D Craft Lab — independent moving cloud layer */
(() => {
    'use strict';
    const background = document.getElementById('forest-background');
    if (!background || document.getElementById('living-clouds')) return;

    // ADJUST THESE SETTINGS
    const CLOUD_SPEED = 1.0;       // smaller = slower
    const DAY_OPACITY = 0.88;      // 0 to 1
    const NIGHT_OPACITY = 0.80;    // 0 to 1
    const CLOUDS = [
        // file, width (% of forest), top (% of forest), duration (seconds), initial phase, opacity
        {file:'cloud1.png', width:13, top:5.5, seconds:180, phase:.56, opacity:.75},
        {file:'cloud2.png', width:18, top:7.2, seconds:215, phase:.29, opacity:.72},
        {file:'cloud3.png', width:12, top:2.7, seconds:155, phase:.12, opacity:.85}
    ];
    const path = 'assets/backgrounds/cloud/';
    const layer = document.createElement('div');
    layer.id = 'living-clouds';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('--cloud-day-opacity', DAY_OPACITY);
    layer.style.setProperty('--cloud-night-opacity', NIGHT_OPACITY);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    // Wait for the mask, so there is no flash of clouds over the forest.
    const mask = new Image();
    mask.onload = () => {
        for (const c of CLOUDS) {
            const track = document.createElement('div');
            track.className = 'cloud-track';
            const duration = c.seconds / Math.max(.05, CLOUD_SPEED);
            track.style.setProperty('--cloud-top', `${c.top}%`);
            track.style.setProperty('--cloud-width', `${c.width}%`);
            track.style.setProperty('--cloud-duration', `${duration}s`);
            track.style.setProperty('--cloud-delay', `${-duration*c.phase}s`);
            track.style.setProperty('--cloud-opacity', c.opacity);
            const img = new Image();
            img.alt = '';
            img.draggable = false;
            img.decoding = 'async';
            img.src = path + c.file;
            track.appendChild(img);
            layer.appendChild(track);
        }
        background.appendChild(layer);
        const sync = () => layer.classList.toggle('is-paused', document.hidden || reduced.matches);
        document.addEventListener('visibilitychange', sync);
        reduced.addEventListener('change', sync);
        sync();
    };
    mask.onerror = () => console.warn('Cloud sky mask missing:', path+'sky-mask.png');
    mask.src = path + 'sky-mask.png';
})();
