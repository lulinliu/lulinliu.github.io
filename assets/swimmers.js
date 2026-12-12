// Character animation inspired by the whales at https://w-r-s.github.io/.
// The pup faces right in a 240-unit coordinate system. Its face, flippers,
// and back are drawn separately so they can move at different rates.
(() => {
    const canvas = document.querySelector('#swimmers');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const root = document.documentElement;
    const coast = document.querySelector('.sky');
    const column = document.querySelector('.content');
    const contrast = matchMedia('(forced-colors: active)');
    const tau = Math.PI * 2;
    const ring = (x, y, r) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.stroke();
    };
    const dot = (x, y, r, ink) => {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fill();
    };

    // Choose the letters once to avoid flicker. A dark contour, spotted
    // back and pale belly use different character densities.
    function coat() {
        const brush = document.createElement('canvas').getContext('2d');
        const body = new Path2D('M42 55C74 51 93 29 141 36C163 -6 222 3 231 42C241 84 202 93 176 97C111 107 93 74 42 70Z');
        const feet = new Path2D('M52 59Q37 31 8 26Q2 45 30 61Q5 59 2 80Q25 92 55 69Z');
        const flipper = new Path2D('M157 66Q132 67 105 110Q146 117 165 72Z');
        const far = new Path2D('M181 82Q188 110 212 110L203 79Z');
        const spots = [[72,57,5],[93,52,6],[110,44,5],[125,56,8],[145,45,5],[105,64,4],[156,29,4],[65,64,3]];
        const points = [];
        let seed = 137;
        function choose(letters) {
            seed = seed * 16807 % 2147483647;
            return letters[seed % letters.length];
        }
        for (const shape of [far, feet, body, flipper]) {
            brush.lineWidth = 7;
            for (let y = 4; y < 120; y += 8) {
                for (let x = 4; x < 240; x += 5) {
                    const border = brush.isPointInStroke(shape, x, y);
                    if (!border && !brush.isPointInPath(shape, x, y)) continue;
                    let letters = '·:.';
                    if (shape !== body) letters = 'x+*';
                    else if (x < 155 && y < 68) letters = ':~+';
                    if (spots.some(([a,b,r]) => (a-x)**2 + (b-y)**2 < r*r)) letters = 'o8#';
                    if (border) letters = '8@%#';
                    // Keep the muzzle clear.
                    if (shape === body && x > 155 && y > 30 && y < 74 && x < 224) continue;
                    points.push({
                        x, y, character: choose(letters),
                        tail: Math.max(0, 1 - x / 145) ** 2,
                        fin: shape === flipper ? (y - 65) / 45 : 0
                    });
                }
            }
        }
        return points;
    }
    const fur = coat();
    const whiskers = new Path2D('M187 58q4 7 11 0q5 7 11 0M198 54v5M182 59l-23 -3M181 63l-19 5M214 59l23 -5M214 63l22 4');
    const star = new Path2D('M170 3l5 -9 4 9 10 2-8 6 1 10-9 -5-9 4 2-10-7-7Z');
    const ripples = [];
    let w, h, gutter, length, compact, time = 0, raf, last, palette;
    function pup(side, x, y, angle, alpha) {
        const phase = time * 2.5 + side;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(side * angle);
        ctx.scale(side * length / 240, length / 240);
        ctx.translate(-120, -60);
        ctx.fillStyle = palette.fur;
        ctx.font = 'bold 9px Menlo, Consolas, monospace';
        for (const p of fur) {
            const beat = Math.sin(phase + p.x * .025);
            ctx.fillText(p.character, p.x + p.fin * 12 * Math.cos(phase),
                p.y + 26 * p.tail * beat + p.fin * 7 * Math.sin(phase));
        }
        ctx.strokeStyle = palette.eye;
        ctx.lineWidth = 2.2;
        ctx.stroke(whiskers);
        const blink = (time + side + 1) % 5.7 < .16;
        for (const eye of [174, 216]) {
            if (blink) {
                ctx.beginPath();
                ctx.arc(eye, 42, 5, 0, Math.PI);
                ctx.stroke();
            } else {
                dot(eye, 43, 6.5, palette.eye);
                dot(eye + 2, 41, 2, palette.light);
            }
        }
        dot(198, 53, 4.3, palette.eye);
        ctx.fillStyle = palette.star;
        ctx.fill(star);
        // Let bubbles rise vertically even when the seal banks.
        const nose = ctx.getTransform().transformPoint({x: 232, y: 49});
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = palette.fur;
        const ratio = ctx.getTransform().a;
        for (let i = 0; i < 4; i++) {
            const age = (time * .32 + i / 4) % 1;
            ctx.globalAlpha = alpha * Math.sin(age * Math.PI);
            ring(nose.x / ratio + side * (5 + age * 11) + 4 * Math.sin(age * 10),
                 nose.y / ratio - age * length * .52, 1.3 + age * 3.6);
        }
        ctx.restore();
    }

    function paint() {
        ctx.clearRect(0, 0, w, h);
        const top = Math.max(95, coast.getBoundingClientRect().bottom);
        if (top < h + length) {
            if (compact) {
                // Small screens have no empty margin. Fade behind the content.
                const x = w / 2 + (w - length) * .45 * Math.cos(.27 * time + .5);
                const y = top + (h - top) * (.36 + .23 * Math.sin(.41 * time + 1.25));
                pup(1, x, y, .28 * Math.cos(.41 * time), .095);
            } else {
                for (const side of [1, -1]) {
                    const t = time * (side === 1 ? .24 : .197) + side * .72;
                    const edge = gutter * (.47 + .06 * Math.sin(t * 1.65));
                    const band = Math.max(0, h - top - length * .84);
                    const y = top + length * .42 + band * (.49 - .4 * Math.sin(t));
                    const x = side === 1 ? edge : w - edge;
                    pup(side, x, y, -.47 * Math.cos(t), .67);
                }
            }
        }
        ctx.strokeStyle = palette.fur;
        for (let i = ripples.length - 1; i >= 0; i--) {
            const {x, y, start} = ripples[i];
            const age = (time - start) / 1.1;
            if (age >= 1) {
                ripples.splice(i, 1);
                continue;
            }
            ctx.globalAlpha = .63 * (1 - age) ** 2;
            for (let j = 0; j < 18; j++) {
                const a = j * tau / 18;
                const radius = 75 * Math.sqrt(age);
                ring(x + radius * Math.cos(a), y + radius * .7 * Math.sin(a), 1 + j % 3);
            }
            ctx.globalAlpha = 1;
        }
    }

    function resize() {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        gutter = (w - column.offsetWidth) / 2;
        compact = gutter < 108;
        length = compact ? Math.min(140, w * .33) : Math.min(246, gutter * .72);
        const scale = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (palette) paint();
    }

    function animate(now) {
        if (now - last >= 1000 / 25) {
            time += Math.min(.08, (now - last) / 1000);
            last = now;
            paint();
        }
        raf = requestAnimationFrame(animate);
    }
    function sync() {
        cancelAnimationFrame(raf);
        palette = root.dataset.theme === 'night'
            ? {fur:'#8dd6ff', eye:'#c5ebff', light:'#132d45', star:'#ffe089'}
            : {fur:'#4199c9', eye:'#0d527f', light:'#fff', star:'#ffb52b'};
        if (root.hasAttribute('data-idle') || contrast.matches || document.hidden) return;
        if (root.hasAttribute('data-still')) ripples.length = 0;
        paint();
        last = performance.now();
        if (!root.hasAttribute('data-still')) raf = requestAnimationFrame(animate);
    }
    addEventListener('pointerdown', event => {
        if (root.hasAttribute('data-still') || event.button !== 0 ||
            event.target.closest('a,button,dialog,header,.sky')) return;
        if (ripples.length >= 5) ripples.shift();
        ripples.push({x: event.clientX, y: event.clientY, start: time});
    });
    addEventListener('resize', resize);
    addEventListener('scroll', () => {
        if (root.hasAttribute('data-still')) paint();
    }, {passive: true});
    new MutationObserver(sync).observe(root, {
        attributes: true, attributeFilter: ['data-theme', 'data-still', 'data-idle']
    });
    contrast.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    resize();
    sync();
})();
