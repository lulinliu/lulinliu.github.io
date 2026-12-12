// Original ASCII harbor seal, inspired by the motion at https://w-r-s.github.io/.
(() => {
    const root = document.documentElement;
    const hero = document.querySelector('#seal');
    const water = document.querySelector('#swimmers');
    const column = document.querySelector('.content');
    const ctx = hero.getContext('2d');
    const sea = water.getContext('2d');
    if (!ctx || !sea) return;

    const contrast = matchMedia('(forced-colors: active)');
    const light = ['', '#91bff1', '#579fe5', '#287dd7', '#2265bf', '#134fc2', '#153ea1', '#06193c', '#fff'];
    const dark = ['', '#385681', '#508cc9', '#71b9ff', '#91ccff', '#83e3f5', '#a8dffa', '#ecfbff', '#0b101a'];
    const ripples = [];
    let width, height, gutter, size, palette, time = 0, frame, last;
    const type = n => '740 '+ n + 'px "JetBrains Mono", Menlo, monospace';

    // Path masks place text, never pixels, on the visible canvas.
    function sealGlyphs() {
        const mask = document.createElement('canvas');
        mask.width = 640;
        mask.height = 370;
        const brush = mask.getContext('2d', {willReadFrequently: true});
        const path = (d, value, width=0) => {
            brush.fillStyle = brush.strokeStyle = 'rgb(' + value + ',0,0)';
            const p = new Path2D(d);
            if (width) {
                brush.lineWidth = width;
                brush.lineJoin = brush.lineCap = 'round';
                brush.stroke(p);
            } else brush.fill(p);
        };
        const ellipse = (cx, cy, rx, ry, shade, angle=0) => {
            brush.fillStyle = 'rgb(' + shade + ',0,0)';
            brush.beginPath();
            brush.ellipse(cx,cy,rx,ry,angle,0,2*Math.PI);
            brush.fill();
        };
        const outline = (d, tone) => { path(d,tone); path(d,6,12); };
        const backFin = 'M175 198Q130 263 73 275Q50 280 59 257Q80 212 101 183Z';
        const tail = 'M492 176C488 116 469 110 487 49C523 53 539 92 534 125C556 86 598 80 628 88Q617 148 517 185Z';
        const body = 'M49 134C49 14 191 -6 247 82C345 50 423 135 503 138L535 156C472 244 391 292 270 272C157 252 43 230 49 134Z';
        const fin = 'M228 179Q300 190 324 294Q335 325 300 314Q230 283 207 215';
        outline(backFin, 4);
        outline(tail, 3);
        path('M492 67Q500 113 516 145M603 100Q552 125 526 157',5,7);
        outline(body, 2);
        path('M235 86C355 61 405 156 523 157Q474 195 399 207C325 172 311 132 254 141Z',3);
        path('M87 194C152 227 239 204 336 228Q414 245 463 218Q347 316 147 229Z',1);
        path('M80 171C59 67 169 29 228 92Q256 128 243 157T169 220Q113 209 80 171Z',1);
        [[264,100,9,8],[289,121,15,11],[321,99,11,7],[355,134,18,11],[392,160,10,7],
         [332,159,8,7],[426,151,9,6],[454,170,13,7],[289,158,9,7],[370,193,14,9],
         [118,64,8,6],[174,62,13,8],[198,83,8,6],[217,98,6,4],[304,184,6,5]]
         .forEach(([x,y,w,h],i) => ellipse(x,y,w,h,5,.31*Math.sin(i)));
        path(fin,3);
        path(fin,6,11);
        path('M245 244Q263 269 311 300M286 256L310 288',5,7);
        const base = brush.getImageData(0,0,640,370).data;

        // Eyes, twin whisker pads and mouth are sampled more finely than fur.
        brush.clearRect(0,0,640,370);
        const face = () => {
            for (const [x,y] of [[93,129],[181,116]]) {
                ellipse(x,y,15,17,7);
                ellipse(x-4,y-6,6,6,8);
                ellipse(x+6,y+6,2.8,2.8,8);
            }
            path('M124 145C126 137 145 133 150 140Q150 150 140 155Q129 156 124 145Z',7);
            path('M139 152L141 163Q134 180 121 168M141 162Q153 174 163 160',7,5);
            path('M110 157L25 150M111 165L23 176M115 174L46 206M174 147L252 125M176 154L257 151M175 163L242 180',6,3.8);
            return brush.getImageData(0,0,640,370).data;
        };
        const chars = ['', '.:·', ':;=+', '!=+~*', '/}{x', '[0]1%', '##@%', '@##','·'];
        const cloud = [];
        let seed = 3325;
        function sample(pixels,dx,dy,x0,x1,y0,y1) {
            for (let y = y0; y < y1; y+=dy) {
                for (let x = x0; x < x1; x+=dx) {
                    const index = 4 * (640*Math.floor(y) + Math.floor(x));
                    if (pixels[index+3]<100) continue;
                    const level = Math.max(1, Math.min(8,pixels[index]));
                    seed = seed * 16807 % 2147483647;
                    const alphabet = chars[level];
                    const glyph = alphabet[seed%alphabet.length];
                    const detail = dx < 5;
                    if (!detail && ((x-93)**2 + (y-129)**2 < 380 || (x-181)**2 + (y-116)**2 < 380)) continue;
                    cloud.push({
                        x, y, level, glyph, detail,
                        eye: detail && ((x-93)**2 + (y-129)**2 < 368 || (x-181)**2 + (y-116)**2 < 368),
                        tail: 42 * Math.max(0, (x-340)/290) ** 2,
                        fin: x > 202 && x < 340 ? Math.max(0, (y-218)/98) ** 2 * 23 : 0
                    });
                }
            }
        }
        sample(base,7,10,0,640,0,370);
        sample(face(),3,4,18,264,80,210);
        return cloud.sort((a,b) => a.detail-b.detail || a.level-b.level);
    }

    // Each character travels with its part of the seal. The wave strengthens
    // towards the hind flippers, with a separate, slower front flipper stroke.
    const coat = sealGlyphs();
    function seal(pen, phase, small) {
        const blink = !root.hasAttribute('data-still') && phase % 5.7 > 5.52;
        const stroke = Math.sin(phase * 2.27);
        let ink, font;
        for (const point of coat) {
            if (point.eye && blink) continue;
            if (point.level !== ink) {
                ink = point.level;
                pen.fillStyle = palette[ink];
            }
            if (point.detail !== font) {
                font = point.detail;
                pen.font = type(font ? 6 : 12);
            }
            const dy = point.tail && point.tail * Math.sin(phase * 2.6 + point.x / 90);
            const dx = point.fin * stroke;
            pen.fillText(point.glyph, point.x + dx + dy * .16, point.y + dy - dx * .54);
        }
        if (blink) {
            pen.font = type(35);
            pen.fillStyle = palette[7];
            pen.fillText('⌣', 93, 129);
            pen.fillText('⌣', 181, 116);
        }
        for (let i = 0; i < 5; ++i) {
            const f = (phase * .32 + i / 5) % 1;
            pen.font = type(15 + i * 3);
            pen.fillStyle = palette[i % 2 ? 2 : 3];
            pen.save();
            pen.globalAlpha *= Math.sin(Math.PI * f);
            pen.fillText(i % 2 ? 'o' : '°', 44 - f * 68 + 9 * Math.cos(f * 10), 160 - f * (small ? 225 : 218));
            pen.restore();
        }
    }

    function drawHero() {
        ctx.clearRect(0, 0, 800, 528);
        ctx.save();
        ctx.translate(400 + 16 * Math.cos(time * .69), 268 + 15 * Math.sin(time * 1.16));
        ctx.rotate(.098 * Math.sin(time * 1.16 - .55));
        ctx.scale(1.08, 1.08);
        ctx.translate(-334, -162);
        seal(ctx, time, false);
        // Short drifting lines of code trailing the swimmer.
        ctx.font = type(14);
        ctx.fillStyle = palette[3];
        for (let i = 0; i < 21; i++) {
            const f = (time * .18 + i * .195) % 1;
            ctx.globalAlpha = (.25 + .3 * Math.cos(i * .7) ** 2) * Math.sin(f * Math.PI);
            ctx.fillText('~-.+~'[i%5], 488 + f * 216, 200 + (i%4)*22 + 7*Math.sin(10*f+i));
        }
        ctx.restore();
    }

    function drawMargins(top) {
        if (!size && !ripples.length) return;
        sea.clearRect(0, 0, width, height);
        if (size > 0 && top < height) {
            const alpha = Math.min(1, (height - top) / 225);
            for (const side of [1, -1]) {
                const t = time * (side === 1 ? .24 : .197) + side * .72;
                const edge = gutter * (.47 + .065 * Math.sin(t * 1.65));
                const band = Math.max(0, height - top - size * .84);
                const y = top + size * .42 + band * (.49 - .4 * Math.sin(t));
                const x = side === 1 ? edge : width - edge;
                sea.save();
                sea.globalAlpha = .52 * alpha;
                sea.translate(x, y);
                sea.rotate(-side * .47 * Math.cos(t));
                sea.scale(-side * size / 640, size / 640);
                sea.translate(-322, -161);
                seal(sea, time + 2 + side, true);
                sea.restore();
            }
        }
        sea.fillStyle = palette[3];
        sea.font = type(13);
        for (let i = ripples.length - 1; i >= 0; i--) {
            const {x, y, start} = ripples[i];
            const age = (time - start) / 1.1;
            if (age >= 1) {
                ripples.splice(i, 1);
                continue;
            }
            sea.globalAlpha = .75 * (1 - age) ** 2;
            for (let j = 0; j < 22; j++) {
                const a = j * Math.PI / 11;
                const radius = 85 * Math.sqrt(age);
                sea.fillText(j % 3 ? '·' : '°', x + radius * Math.cos(a), y + radius * .7 * Math.sin(a));
            }
            sea.globalAlpha = 1;
        }
    }
    function draw() {
        const box = hero.getBoundingClientRect();
        if (box.bottom > 0 && box.top < height) drawHero();
        drawMargins(Math.max(95, column.getBoundingClientRect().top));
    }
    function resize() {
        width = water.clientWidth;
        height = water.clientHeight;
        gutter = (width - column.offsetWidth) / 2;
        size = gutter < 120 ? 0 : Math.min(258, gutter * .76);
        const scale = Math.min(devicePixelRatio || 1, 2);
        water.width = Math.round(width * scale);
        water.height = Math.round(height * scale);
        sea.setTransform(scale, 0, 0, scale, 0, 0);
        sea.textAlign = 'center';
        sea.textBaseline = 'middle';
        hero.width = 1600;
        hero.height = 1056;
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        sync();
    }
    function animate(now) {
        if (now - last >= 1000 / 25) {
            time += Math.min(.08, (now - last) / 1000);
            last = now;
            draw();
        }
        frame = requestAnimationFrame(animate);
    }
    function sync() {
        cancelAnimationFrame(frame);
        palette = root.dataset.theme === 'night' ? dark : light;
        if (root.hasAttribute('data-idle') || contrast.matches || document.hidden) return;
        if (root.hasAttribute('data-still')) {
            ripples.length = 0;
            sea.clearRect(0,0,width,height);
        }
        draw();
        last = performance.now();
        if (!root.hasAttribute('data-still')) frame = requestAnimationFrame(animate);
    }
    addEventListener('pointerdown', event => {
        if (root.hasAttribute('data-still') || event.button !== 0 ||
            event.target.closest('a,button,dialog,header')) return;
        if (ripples.length >= 5) ripples.shift();
        ripples.push({x: event.clientX, y: event.clientY, start: time});
    });
    addEventListener('resize', resize);
    addEventListener('scroll', () => {
        if (root.hasAttribute('data-still')) draw();
    }, {passive: true});
    new MutationObserver(sync).observe(root, {
        attributes: true, attributeFilter: ['data-theme', 'data-still', 'data-idle']
    });
    contrast.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    resize();
    document.fonts.ready.then(sync);
})();
