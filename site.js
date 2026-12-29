// The number stays out of the markup, so the button only appears when this script can open it.
document.querySelectorAll('[data-wa]').forEach(function (b) {
    b.parentElement.hidden = false;
    b.addEventListener('click', function () {
        window.open('https://wa.me/' + atob(b.dataset.wa).split('').reverse().join(''), '_blank', 'noopener');
    });
});

// The links, and the text of a page with the class pixels, are spelled in squares. Each square is a whole number of the
// screen's own pixels and the gap is one of them, and every text starts on a whole pixel, so that they are all sharp and even.
(function () {
    const root = document.documentElement, texts = [...document.querySelectorAll('.nav li a, .links a, .links button, .pixels :is(h2, h3, h4, p, dt, dd, .actions a)')];
    function fit() {
        const dots = devicePixelRatio || 1;
        const set = (name, square, gap) => {
            root.style.setProperty('--square' + name, square / dots + 'px');
            root.style.setProperty('--gaps' + name, 100 * gap / square);
        };
        const small = Math.max(1, Math.floor((root.clientWidth < 320 ? 1.7 : 2) * dots + .25)), large = Math.max(small + 1, Math.floor((root.clientWidth < 320 ? 2.4 : 3) * dots + .25));
        set('', small, small < 4 ? 0 : 1);
        set('-large', large, large < 4 ? 0 : Math.round(large * .2));
        for (const w of texts) w.style.left = w.style.top = '';
        const at = texts.map(w => { const text = document.createRange(); text.selectNodeContents(w); return text.getBoundingClientRect(); });
        texts.forEach((w, i) => {
            const off = v => (Math.round(v * dots) - v * dots) / dots;
            w.style.left = off(at[i].left + scrollX) + 'px';
            w.style.top = off(at[i].top + scrollY) + 'px';
        });
    }
    fit();
    document.fonts.ready.then(fit);
    addEventListener('resize', fit);
})();
