// The number stays out of the markup, so the button only appears when this script can open it.
document.querySelectorAll('[data-wa]').forEach(function (b) {
    b.parentElement.hidden = false;
    b.addEventListener('click', function () {
        window.open('https://wa.me/' + atob(b.dataset.wa).split('').reverse().join(''), '_blank', 'noopener');
    });
});
