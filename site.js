// The number stays out of the markup, so the button only appears when this script can open it.
document.querySelectorAll('[data-wa]').forEach(function (b) {
    b.parentElement.hidden = false;
    b.addEventListener('click', function () {
        window.open('https://wa.me/' + atob(b.dataset.wa).split('').reverse().join(''), '_blank', 'noopener');
    });
});

// The links are spelled in squares. Each square is a whole number of the screen's own pixels and the gap is one of them,
// and every word starts on a whole pixel, so that they are all sharp and even.
(function () {
    const root = document.documentElement, words = [...document.querySelectorAll('.nav li a, .links a, .links button')];
    function fit() {
        const dots = devicePixelRatio || 1, square = Math.max(1, Math.floor((root.clientWidth < 320 ? 1.7 : 2) * dots + .25));
        root.style.setProperty('--square', square / dots + 'px');
        root.style.setProperty('--gaps', square < 4 ? 0 : 100 / square);
        for (const w of words) w.style.left = w.style.top = '';
        const at = words.map(w => { const text = document.createRange(); text.selectNodeContents(w); return text.getBoundingClientRect(); });
        words.forEach((w, i) => {
            const off = v => (Math.round(v * dots) - v * dots) / dots;
            w.style.left = off(at[i].left + scrollX) + 'px';
            w.style.top = off(at[i].top + scrollY) + 'px';
        });
    }
    fit();
    document.fonts.ready.then(fit);
    addEventListener('resize', fit);
})();
