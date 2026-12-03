/** Position one visible level. All measurements use untransformed layout sizes. */
define('qui/controls/menu/position', [], function () {
    'use strict';

    const edge = 8;
    const overlap = 4;
    const clamp = (value, max) => Math.max(edge, Math.min(value, max - edge));

    return function position(level, parent, point, placement) {
        const {panel, anchor} = level;
        const rect = anchor.getBoundingClientRect();
        const width = panel.offsetWidth;
        const height = panel.offsetHeight;
        const viewport = document.documentElement;
        const maxX = viewport.clientWidth - width;
        const maxY = viewport.clientHeight - height;
        let x = rect.right - width;
        let y;
        let origin = 'right top';

        panel.classList.remove('qui-menu--anchored');
        level.back.hidden = true;
        if (parent) {
            const bounds = parent.panel.getBoundingClientRect();
            const right = bounds.right - overlap;
            const left = bounds.left + overlap - width;
            y = rect.top;
            if (right <= maxX - edge) {
                x = right;
                origin = 'left top';
            } else if (left >= edge) {
                x = left;
            } else {
                level.back.hidden = false;
                x = bounds.left;
                y = bounds.top;
                parent.panel.inert = true;
                parent.panel.style.visibility = 'hidden';
            }
        } else if (point) {
            x = point.x <= maxX - edge ? point.x : point.x - width;
            y = point.y <= maxY - edge ? point.y : point.y - height;
            origin = (x === point.x ? 'left' : 'right') + (y === point.y ? ' top' : ' bottom');
        } else {
            // Read a computed margin so rem, calc() and theme overrides resolve to pixels.
            panel.classList.add('qui-menu--anchored');
            const gap = parseFloat(getComputedStyle(panel).marginBlockStart);
            y = rect.bottom + gap;
            if (placement !== 'top' && CSS.supports('position-area: block-end') && typeof panel.showPopover === 'function') {
                panel.style.left = '';
                panel.style.top = '';
                const box = panel.getBoundingClientRect();
                if (box.left >= edge && box.right <= viewport.clientWidth - edge &&
                    box.top >= edge && box.bottom <= viewport.clientHeight - edge) {
                    panel.style.transformOrigin = (box.left >= rect.left ? 'left' : 'right') +
                        (box.bottom <= rect.top ? ' bottom' : ' top');
                    return;
                }
            }
            panel.classList.remove('qui-menu--anchored');
            if ((placement === 'top' && rect.top >= height + gap + edge) ||
                (y > maxY - edge && rect.top > viewport.clientHeight - rect.bottom)) {
                y = rect.top - gap - height;
                origin = 'right bottom';
            }
        }
        panel.style.left = clamp(x, maxX) + 'px';
        panel.style.top = clamp(y, viewport.clientHeight - panel.offsetHeight) + 'px';
        panel.style.transformOrigin = origin;
    };
});
