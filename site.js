// The number stays out of the markup, so the button only appears when this script can open it.
document.querySelectorAll('[data-wa]').forEach(function (b) {
    b.parentElement.hidden = false;
    b.addEventListener('click', function () {
        window.open('https://wa.me/' + atob(b.dataset.wa).split('').reverse().join(''), '_blank', 'noopener');
    });
});

// A link of the visitor's own: hold the logo for a second to add, change or remove one.
// It is kept in this browser only and is never sent anywhere.
(function () {
    var KEY = 'own-link', logo = document.querySelector('.logo'), list = document.querySelector('.links');
    if (!logo || !list || !window.HTMLDialogElement) return;

    function web(text) {   // the full address, or '' if it isn't an https one
        text = String(text || '').trim();
        if (text && !/^[a-z][a-z0-9+.-]*:/i.test(text)) text = 'https://' + text;
        try { var u = new URL(text); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch (e) { return ''; }
    }
    function read() {
        try {
            var s = JSON.parse(localStorage.getItem(KEY)), url = s && web(s.url);
            return url ? { name: String(s.name || '').slice(0, 24) || new URL(url).hostname, url: url } : null;
        } catch (e) { return null; }
    }

    var item;
    function show() {
        var own = read();
        if (item) item.remove();
        item = null;
        if (!own) return;
        item = document.createElement('li');
        var a = item.appendChild(document.createElement('a'));
        a.href = own.url;
        a.rel = 'noreferrer';
        a.textContent = own.name;
        list.appendChild(item);
    }
    show();

    var box;
    function open() {
        if (!box) {
            box = document.createElement('dialog');
            box.className = 'own';
            box.setAttribute('aria-labelledby', 'own-title');
            box.innerHTML = '<form method="dialog"><h2 id="own-title">Your own link</h2>' +
                '<p class="muted">Saved on this device only. Nobody else sees it.</p>' +
                '<label>Name<input name="label" maxlength="24" autocomplete="off" required></label>' +
                '<label>Address<input name="address" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" required></label>' +
                '<div><button class="btn" value="save">Save</button><button value="cancel" formnovalidate>Cancel</button><button value="remove" formnovalidate>Remove</button></div></form>';
            document.body.appendChild(box);
            var form = box.firstChild, address = form.elements.address;
            address.addEventListener('input', function () { address.setCustomValidity(''); });
            form.addEventListener('submit', function (e) {
                var what = e.submitter ? e.submitter.value : 'save';
                try {
                    if (what === 'remove') localStorage.removeItem(KEY);
                    if (what === 'save') {
                        var url = web(address.value);
                        if (!url) throw new Error('Enter an address that starts with https://');
                        try { localStorage.setItem(KEY, JSON.stringify({ name: form.elements.label.value.trim(), url: url })); }
                        catch (err) { throw new Error('This browser won’t let the page save it.'); }
                    }
                } catch (err) {
                    e.preventDefault();
                    address.setCustomValidity(err.message);
                    address.reportValidity();
                    return;
                }
                show();
            });
        }
        var own = read(), f = box.firstChild.elements;
        f.label.value = own ? own.name : '';
        f.address.value = own ? own.url : '';
        f.address.setCustomValidity('');
        box.querySelector('[value=remove]').hidden = !own;
        if (!box.open) box.showModal();
    }

    var timer, held = false, x, y;
    function stop() { clearTimeout(timer); }
    logo.draggable = false;   // a drag would cut the hold short
    logo.addEventListener('pointerdown', function (e) {
        held = false;
        stop();
        if (e.button || !e.isPrimary) return;
        x = e.clientX; y = e.clientY;
        timer = setTimeout(function () { held = true; open(); }, 1000);
    });
    logo.addEventListener('pointermove', function (e) { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) stop(); });
    ['pointerleave', 'pointercancel'].forEach(function (type) { logo.addEventListener(type, stop); });
    logo.addEventListener('contextmenu', function (e) { if (e.pointerType === 'touch') e.preventDefault(); });
    logo.addEventListener('pointerup', stop);
    // Letting go after a hold must not follow the logo's own link.
    logo.addEventListener('click', function (e) {
        if (held) e.preventDefault();
        held = false;
    });
})();
