// The number stays out of the markup, so the button only appears when this script can open it.
document.querySelectorAll('[data-wa]').forEach(function (b) {
    b.parentElement.hidden = false;
    b.addEventListener('click', function () {
        window.open('https://wa.me/' + atob(b.dataset.wa).split('').reverse().join(''), '_blank', 'noopener');
    });
});

// The avatar in the menu bar: draw on it, recolor it or shuffle it. It is kept in this browser only.
// Without this script it is a plain link to the login.
(function () {
    var KEY = 'avatar', SIZE = 8, me = document.querySelector('.me');
    if (!me || !HTMLElement.prototype.hasOwnProperty('popover')) return;
    var COLORS = [['White', '#F2F5F7'], ['Lime', '#C8FF3E'], ['Blue', '#5AC8FF'], ['Coral', '#FF7A5C'], ['Violet', '#B79CFF']];
    var START = { color: 0, dots: '0011110000111100001111000001100001111110111111111111111111111111' };

    function read() {
        try {
            var s = JSON.parse(localStorage.getItem(KEY));
            if (s && COLORS[s.color] && /^[01]{64}$/.test(s.dots)) return { color: s.color, dots: s.dots };
        } catch (e) { /* blocked storage: start from the default */ }
        return { color: START.color, dots: START.dots };
    }
    function draw(svg) {
        var d = '';
        for (var i = 0; i < 64; i++) if (now.dots[i] === '1') d += 'M' + i % SIZE + ' ' + Math.floor(i / SIZE) + 'h1v1h-1z';
        svg.firstElementChild.setAttribute('d', d);
        svg.style.color = COLORS[now.color][1];
    }

    var now = read(), small = me.querySelector('svg'), menu, big, inks;
    draw(small);

    function change(next) {
        now = next;
        try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) { /* it lasts until the page closes */ }
        show();
    }
    function show() {
        draw(small);
        draw(big);
        inks.forEach(function (b, i) { b.setAttribute('aria-pressed', i === now.color); });
    }
    function shuffle() {
        var dots = '';
        for (var y = 0; y < SIZE; y++) {
            var half = '';
            for (var x = 0; x < SIZE / 2; x++) half += Math.random() < .5 ? '1' : '0';
            dots += half + half.split('').reverse().join('');   // mirrored, so it reads as a face
        }
        change({ color: Math.floor(Math.random() * COLORS.length), dots: dots });
    }

    function build() {
        menu = document.createElement('div');
        menu.className = 'menu';
        menu.id = 'me-menu';
        menu.popover = 'auto';
        menu.setAttribute('role', 'group');
        menu.setAttribute('aria-label', 'Your avatar');
        menu.innerHTML = '<a class="btn">Log in</a>' +
            '<svg class="draw" viewBox="0 0 8 8" shape-rendering="crispEdges" role="img" aria-label="Your avatar, eight by eight squares. Draw on it to change it."><path fill="currentColor"/></svg>' +
            '<p class="muted">Tap the squares to draw.</p>' +
            '<div>' + COLORS.map(function (c) { return '<button type="button" class="ink" aria-label="' + c[0] + '" style="--c:' + c[1] + '"></button>'; }).join('') + '</div>' +
            '<div><button type="button">Shuffle</button><button type="button">Reset</button></div>';
        menu.firstChild.href = me.href;
        menu.firstChild.rel = me.rel;
        document.body.appendChild(menu);
        big = menu.querySelector('.draw');
        inks = Array.prototype.slice.call(menu.querySelectorAll('.ink'));
        inks.forEach(function (b, i) { b.addEventListener('click', function () { change({ color: i, dots: now.dots }); }); });
        var last = menu.lastChild.children;
        last[0].addEventListener('click', shuffle);
        last[1].addEventListener('click', function () { change({ color: START.color, dots: START.dots }); });

        // The first square decides whether the stroke fills or clears.
        var fill = null;
        function dot(e) {
            var r = big.getBoundingClientRect();
            var x = Math.floor((e.clientX - r.left) / r.width * SIZE), y = Math.floor((e.clientY - r.top) / r.height * SIZE);
            if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
            var i = y * SIZE + x;
            if (fill === null) fill = now.dots[i] === '1' ? '0' : '1';
            if (now.dots[i] !== fill) change({ color: now.color, dots: now.dots.slice(0, i) + fill + now.dots.slice(i + 1) });
        }
        big.addEventListener('pointerdown', function (e) {
            if (e.button || !e.isPrimary) return;
            fill = null;
            try { big.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
            dot(e);
        });
        big.addEventListener('pointermove', function (e) { if (fill !== null && e.isPrimary) dot(e); });
        ['pointerup', 'pointercancel'].forEach(function (type) { big.addEventListener(type, function () { fill = null; }); });
        // The home page's squares follow the pointer; not while it is in here.
        ['pointerdown', 'pointermove'].forEach(function (type) { menu.addEventListener(type, function (e) { e.stopPropagation(); }); });
        menu.addEventListener('toggle', function (e) {
            me.setAttribute('aria-expanded', e.newState === 'open');
            if (e.newState === 'closed' && menu.contains(document.activeElement)) me.focus();
        });
        show();
    }

    me.setAttribute('role', 'button');
    me.setAttribute('aria-label', 'Your avatar and login');
    me.setAttribute('aria-expanded', 'false');
    // Pressing outside closes the menu before the click arrives, so remember whether it was open.
    var wasOpen = false;
    me.addEventListener('pointerdown', function () { wasOpen = !!menu && menu.matches(':popover-open'); });
    me.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); me.click(); } });
    me.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;   // opening the login in a new tab still works
        e.preventDefault();
        if (!menu) build();
        if (wasOpen || menu.matches(':popover-open')) { wasOpen = false; if (menu.matches(':popover-open')) menu.hidePopover(); return; }
        menu.style.top = Math.max(12, Math.min(me.getBoundingClientRect().bottom + 8, innerHeight - 430)) + 'px';
        menu.showPopover();
        menu.firstChild.focus({ preventScroll: true });
    });
})();
