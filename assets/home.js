(() => {
    const root = document.documentElement;
    const find = selector => document.querySelector(selector);
    const all = selector => Array.from(document.querySelectorAll(selector));
    const header = find('header');
    const menu = find('#menu');
    const motion = find('#motion');
    const theme = find('#theme');
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const viewer = find('#viewer');
    const floe = find('.floe');
    const older = find('#older');

    function save(key, value) {
        try { localStorage.setItem(key, value); } catch {}
    }

    function label(button, text) {
        button.title = text;
        button.setAttribute('aria-label', text);
    }

    function updateSettings() {
        const night = root.dataset.theme === 'night';
        const still = root.hasAttribute('data-still');
        label(theme, night ? 'Switch to daylight' : 'Switch to night');
        label(motion, still ? 'Play animation' : 'Pause animation');
        find('meta[name="theme-color"]').content = night ? '#0c1d2d' : '#eff9ff';
        if (still) {
            all('article video').forEach(stopPreview);
            floe.getAnimations({subtree: true}).forEach(anim => {
                if (!(anim instanceof CSSAnimation)) anim.finish();
            });
        }
    }
    theme.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'night' ? 'day' : 'night';
        save('theme', root.dataset.theme);
        updateSettings();
    });
    motion.addEventListener('click', () => {
        const paused = root.toggleAttribute('data-still');
        save('motion', paused ? 'off' : 'on');
        updateSettings();
    });
    quiet.addEventListener('change', () => {
        root.toggleAttribute('data-still', quiet.matches);
        save('motion', '');
        updateSettings();
    });
    updateSettings();

    // Keep the section indicator in sync with the viewport, including the short final section.
    const links = all('nav a');
    const sections = links.map(link => find(link.hash));
    function onScroll() {
        header.classList.toggle('raised', scrollY > 6);
        let index = 0;
        sections.forEach((section, i) => {
            if (section.getBoundingClientRect().top < innerHeight * .28) index = i;
        });
        if (innerHeight + scrollY >= root.scrollHeight - 3) index = links.length - 1;
        links.forEach((link, i) => {
            if (index === i) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
    }
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', onScroll);
    window.addEventListener('pageshow', onScroll);
    function setMenu(open) {
        header.classList.toggle('expanded', open);
        menu.setAttribute('aria-expanded', open);
    }
    menu.addEventListener('click', event => {
        const open = !header.classList.contains('expanded');
        setMenu(open);
        if (open && event.detail === 0) links[0].focus();
    });
    document.addEventListener('click', event => {
        if (!menu.contains(event.target)) setMenu(false);
    });
    header.addEventListener('focusout', event => {
        if (!header.contains(event.relatedTarget)) setMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && header.classList.contains('expanded')) {
            setMenu(false);
            menu.focus();
        }
    });
    matchMedia('(max-width: 740px)').addEventListener('change', () => setMenu(false));

    let copyTimer;
    const copy = find('#copy');
    copy.addEventListener('click', async () => {
        const status = find('.email span');
        const address = find('.email a');
        try {
            await navigator.clipboard.writeText(address.textContent);
            status.textContent = 'Copied!';
            copy.classList.add('done');
        } catch {
            const range = document.createRange();
            range.selectNodeContents(address);
            getSelection().removeAllRanges();
            getSelection().addRange(range);
            status.textContent = 'Email selected';
        }
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            status.textContent = '';
            copy.classList.remove('done');
        }, 1800);
    });

    floe.addEventListener('click', () => {
        if (floe.querySelector('.heart')) return;
        const still = root.hasAttribute('data-still');
        const heart = document.createElement('span');
        heart.className = 'heart';
        heart.setAttribute('aria-hidden', 'true');
        heart.textContent = '♥';
        floe.append(heart);
        if (still) {
            setTimeout(() => heart.remove(), 950);
            return;
        }
        find('.floe img').animate([
            {transform: 'translateY(0)'},
            {transform: 'translateY(-6%) rotate(-4deg)', offset: .36},
            {transform: 'translateY(1%) rotate(1deg)', offset: .8},
            {transform: 'translateY(0)'}
        ], {duration: 700, easing: 'ease-in-out'});
        const rise = heart.animate([
            {opacity: 0, transform: 'scale(.5)'},
            {opacity: 1, transform: 'translateY(-56%) scale(1.1) rotate(12deg)', offset: .3},
            {opacity: 0, transform: 'translateY(-170%) scale(.83) rotate(-8deg)'}
        ], 1300);
        rise.onfinish = () => heart.remove();
    });

    function showAll(open) {
        const items = all('#updates li');
        const count = open ? items.length : 3;
        older.hidden = items.length <= 3;
        items.forEach((item, index) => {
            item.hidden = index >= count;
            item.classList.toggle('last', index === count - 1);
        });
        older.setAttribute('aria-expanded', open);
        older.firstChild.textContent = open ? 'Show less ' : 'All highlights ';
    }
    showAll(false);
    older.addEventListener('click', () => showAll(older.getAttribute('aria-expanded') !== 'true'));

    const filters = all('.filters button');
    const papers = all('#papers article');
    function filterBy(topic) {
        for (const button of filters) {
            button.setAttribute('aria-pressed', button.dataset.filter === topic);
        }
        for (const paper of papers) {
            paper.hidden = topic !== 'all' && !paper.dataset.topic.split(' ').includes(topic);
            const preview = paper.querySelector('video');
            if (paper.hidden && preview) stopPreview(preview);
        }
    }
    filters.forEach(button => button.addEventListener('click', () => {
        filterBy(button.dataset.filter);
        if (papers.some(paper => location.hash === '#' + paper.id) || location.hash.startsWith('#topic-')) {
            history.replaceState(null, '', '#publications');
        }
    }));
    function followHash(hash) {
        const paper = papers.find(item => '#' + item.id === hash);
        if (paper?.hidden) filterBy('all');
        // Keep links to the old topic view usable.
        if (filters.some(item => hash === '#topic-' + item.dataset.filter)) {
            filterBy(hash.slice(7));
            find('#publications').scrollIntoView();
        }
    }
    followHash(location.hash);
    all('#updates a').forEach(link => link.addEventListener('click', () => followHash(link.hash)));
    window.addEventListener('hashchange', () => followHash(location.hash));

    // Only request the full movie when the visitor asks for a preview.
    function stopPreview(video) {
        if (!video.closest('.playing')) return;
        video.pause();
        video.parentElement.classList.remove('playing');
        video.load(); // Restore its poster and cancel any in-flight download.
    }
    all('article video').forEach(video => {
        const link = video.parentElement;
        link.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' || root.hasAttribute('data-still') || viewer.open) return;
            link.classList.add('playing');
            video.muted = true;
            if (video.dataset.previewTime) video.currentTime = Number(video.dataset.previewTime);
            video.play().catch(() => link.classList.remove('playing'));
        });
        link.addEventListener('pointerleave', () => stopPreview(video));
    });

    const photos = all('.photos .preview');
    const media = find('.media');
    const previous = find('#previous');
    const next = find('#next');
    let currentPhoto;
    function display(link) {
        const video = link.querySelector('video');
        currentPhoto = photos.indexOf(link);
        previous.hidden = next.hidden = currentPhoto < 0;
        if (video) {
            stopPreview(video);
            const movie = video.cloneNode(true);
            movie.removeAttribute('aria-hidden');
            movie.setAttribute('aria-label', link.getAttribute('aria-label'));
            movie.controls = true;
            movie.loop = false;
            movie.preload = 'auto';
            movie.muted = true;
            media.replaceChildren(movie);
            movie.play().catch(() => {});
        } else {
            // Keep the thumbnail visible until the original is ready.
            const preview = link.querySelector('img').cloneNode();
            preview.loading = 'eager';
            preview.removeAttribute('width');
            preview.removeAttribute('height');
            preview.alt ||= link.getAttribute('aria-label');
            media.replaceChildren(preview);
            const full = new Image();
            full.alt = preview.alt;
            full.onload = () => preview.replaceWith(full);
            full.src = link.href;
        }
    }
    function step(delta) {
        if (currentPhoto >= 0) display(photos[(currentPhoto + delta + photos.length) % photos.length]);
    }
    all('.preview').forEach(link => link.addEventListener('click', event => {
        if (!viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        display(link);
        viewer.showModal();
    }));
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') step(-1);
        if (event.key === 'ArrowRight') step(1);
    });
    find('#dismiss').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
        if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('close', () => {
        if (!viewer.open) media.replaceChildren();
    });
    function idle() {
        const pause = document.hidden || viewer.open;
        root.toggleAttribute('data-idle', pause);
        if (pause) all('article video').forEach(stopPreview);
    }
    document.addEventListener('visibilitychange', idle);
    new MutationObserver(idle).observe(viewer, {attributes: true, attributeFilter: ['open']});
    onScroll();
})();
