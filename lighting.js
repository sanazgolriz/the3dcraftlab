/* The 3D Craft Lab: independent atmospheric light effects. */
(() => {
    'use strict';
    const background = document.getElementById('forest-background');
    if (!background || document.getElementById('forest-sunlight')) return;

    // CUSTOMIZE THESE SETTINGS
    const STAR_INTENSITY = 1.0;  // 0–1
    const STAR_SPEED = 1.0;       // smaller = slower
    const SUNLIGHT_INTENSITY = 1.0; // 0–1 (0 = original image)
    const SUNLIGHT_SPEED = 1.0;   // smaller = slower

    // Positions in percent of the full original forest image.
    const STAR_POINTS = [[58.167, 5.778], [65.5, 8.741], [63.5, 4.889], [74.417, 3.852], [66.25, 3.111], [65.833, 13.333], [67.917, 3.259], [69.667, 3.556], [62.167, 8.296], [51.167, 4.593], [66.833, 16.593], [59.25, 8.148], [54.917, 8.0], [53.75, 6.963], [66.0, 10.963], [69.833, 15.852], [64.583, 6.222], [79.333, 7.852], [68.417, 7.704], [68.417, 17.481], [67.667, 10.815], [60.167, 9.926]];
    const sun = document.createElement('div');
    sun.id = 'forest-sunlight';
    sun.setAttribute('aria-hidden','true');
    // Match the image actually used by the world, even if its filename changes.
    const dayImage = getComputedStyle(background).backgroundImage;
    if (dayImage && dayImage !== 'none') sun.style.setProperty('--sun-day-image', dayImage);
    sun.style.setProperty('--sun-strength', Math.max(0, Math.min(1,SUNLIGHT_INTENSITY)));
    sun.style.setProperty('--sun-period-a', `${7.4/Math.max(.05,SUNLIGHT_SPEED)}s`);
    sun.style.setProperty('--sun-period-b', `${10.9/Math.max(.05,SUNLIGHT_SPEED)}s`);
    for (const name of ['a','b']) {
        const ray = document.createElement('div');
        ray.className = `forest-sun-ray ray-${name}`;
        sun.appendChild(ray);
    }
    const stars = document.createElement('div');
    stars.id = 'forest-night-stars';
    stars.setAttribute('aria-hidden','true');
    stars.style.setProperty('--star-strength', Math.max(0, Math.min(1,STAR_INTENSITY)));
    for (const [i, [x,y]] of STAR_POINTS.entries()) {
        const star = document.createElement('span');
        star.className = 'forest-star' + (i % 7 === 0 ? ' is-sparkle' : '');
        const period = (3.5 + Math.random()*5.5)/Math.max(.05,STAR_SPEED);
        star.style.left = `${x}%`;
        star.style.top = `${y}%`;
        star.style.setProperty('--star-size', `${(i%7===0 ? .19 : .085+Math.random()*.075)}cqw`);
        star.style.setProperty('--star-period', `${period}s`);
        star.style.setProperty('--star-delay', `${-Math.random()*period}s`);
        star.style.setProperty('--star-peak', `${.58+Math.random()*.42}`);
        star.style.setProperty('--star-color', ['#e5f4ff','#fff8db','#c6e6ff'][i%3]);
        stars.appendChild(star);
    }
    // Insert before moving clouds, so cloud sprites can cover the stars.
    background.prepend(sun,stars);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
        const paused = document.hidden || reduced.matches;
        sun.classList.toggle('is-paused', paused);
        stars.classList.toggle('is-paused', paused);
    };
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    sync();
})();
