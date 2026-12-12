document.addEventListener('DOMContentLoaded', function () {
    const footer = document.querySelector('.footer');
    const fixedButtons = document.querySelector('.fixed-buttons');
    const footerTitle = document.querySelector('.footer #title');
    if (!footer || !footerTitle) {
        return;
    }
    footerTitle.textContent = document.title;
    const scrollPercentage = document.getElementById('scrollPercentage');

    function updateFooterOffset() {
        if (fixedButtons) {
            footer.style.bottom = `${fixedButtons.offsetHeight}px`;
        }
    }

    updateFooterOffset();
    window.addEventListener('resize', updateFooterOffset);

    window.addEventListener('scroll', function () {
        let scrollTop = window.scrollY || document.documentElement.scrollTop;
        let docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        let scrolled = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;

        scrollPercentage.textContent = scrolled.toFixed(0) + '%';

        updateFooterOffset();
        footer.style.display = 'block';
        // Add a timeout to hide the footer after a certain time
        clearTimeout(footer._hideTimeout);
        footer._hideTimeout = setTimeout(() => {
            footer.style.display = 'none';
        }, 1000);
    });
});
