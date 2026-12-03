/** Accessible action, link and selection menu. See Menu.md for the public API. */
define('qui/controls/menu/Menu', [
    'qui/controls/Control',
    'qui/controls/menu/Items',
    'qui/controls/menu/position',
    'css!qui/controls/menu/Menu.css'
], function (Control, Items, position) {
    'use strict';

    function focus(element) {
        element?.focus({preventScroll: true});
        const panel = element?.closest('.qui-menu');
        if (panel && panel.scrollHeight > panel.clientHeight) {
            const row = element.getBoundingClientRect();
            const bounds = panel.getBoundingClientRect();
            if (row.bottom > bounds.bottom) { panel.scrollTop += row.bottom - bounds.bottom; }
            if (row.top < bounds.top) { panel.scrollTop -= bounds.top - row.top; }
        }
    }

    function icon(value, className) {
        const element = value instanceof Element ? value.cloneNode(true) : document.createElement('span');
        if (typeof value === 'string') {
            element.className = value;
        }
        element.classList.add(className);
        element.setAttribute('aria-hidden', 'true');
        return element;
    }

    return new Class({
        Extends: Control,
        Type: 'qui/controls/menu/Menu',

        initialize: function (options) {
            this.parent(options);
            this.items = new Items();
            this.levels = [];
            this.panels = [];
            this.bindings = new Map();
        },

        create: function () {
            return this.$Elm || this.createLevel(0).panel;
        },

        addItem: function (item) { return this.items.addItem(item); },
        addSeparator: function () { this.items.addSeparator(); },
        addSubmenu: function (item) { return this.items.addSubmenu(item); },
        insertAfter: function (id, item) { return this.items.insertAfter(id, item); },

        setTitle: function (title) {
            this.setAttribute('title', title);
            return this;
        },

        bind: function (trigger) {
            const control = trigger;
            trigger = control.getElm?.() || control;
            if (this.bindings.has(trigger)) {
                return this;
            }
            const controller = new AbortController();
            const options = {signal: controller.signal};
            // Standalone QUI buttons start at tabindex=-1; restore it on disposal.
            const includeInTabOrder = control !== trigger && trigger.matches('button[tabindex="-1"]');
            if (includeInTabOrder) { trigger.tabIndex = 0; }
            this.bindings.set(trigger, {controller, includeInTabOrder});
            trigger.setAttribute('aria-haspopup', 'menu');
            trigger.setAttribute('aria-expanded', 'false');
            trigger.addEventListener('click', event => {
                if (this.trigger === trigger) {
                    this.close();
                } else {
                    this.open(trigger, null, !event.detail);
                }
            }, options);
            trigger.addEventListener('keydown', event => {
                if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
                    event.preventDefault();
                    this.open(trigger, null, true);
                    if (event.key === 'ArrowUp') {
                        focus(this.levels[0].rows.at(-1));
                    }
                }
            }, options);
            return this;
        },

        open: function (trigger, point = null, keyboard = !point) {
            this.close(false);
            let items = this.items;
            const before = this.getAttribute('onBeforeOpen');
            if (before) {
                items = items.copy();
                before(items, trigger);
            }
            this.trigger = trigger;
            this.point = point;
            this.session = new AbortController();
            this.previousAnchor = trigger.style.anchorName;
            trigger.style.anchorName = '--qui-menu-' + this.getId();
            trigger.setAttribute('aria-expanded', 'true');
            this.showLevel(items, trigger, keyboard);
            const options = {signal: this.session.signal, capture: true};
            document.addEventListener('pointerdown', event => {
                if (!trigger.contains(event.target) && !this.levels.some(level => level.panel.contains(event.target))) {
                    this.close(false);
                }
            }, options);
            window.addEventListener('resize', () => this.reposition(), options);
            document.addEventListener('scroll', event => {
                if (!this.levels.some(level => level.panel === event.target)) {
                    this.reposition();
                }
            }, options);
            this.fireEvent('open', [this, trigger]);
        },

        showLevel: function (items, anchor, keyboard, moveFocus = true) {
            const depth = this.levels.length;
            const level = this.panels[depth] || this.createLevel(depth);
            const {panel} = level;
            level.anchor = anchor;
            if (level.items !== items || level.revision !== items.revision) {
                this.renderItems(level, items);
            }
            let label;
            if (!depth) {
                const title = this.getAttribute('title');
                const text = (typeof title === 'function' ? title(anchor) : title) || '';
                level.heading.hidden = !text;
                level.heading.textContent = text;
                level.heading.title = text;
                label = text || this.getAttribute('label');
            }
            level.list.setAttribute('aria-label', label || anchor.getAttribute('aria-label') || anchor.textContent.trim());
            anchor.setAttribute('aria-controls', panel.id);
            anchor.setAttribute('aria-expanded', 'true');
            panel.inert = false;
            panel.removeAttribute('aria-hidden');
            panel.hidden = false;
            panel.style.visibility = '';
            const reversing = !keyboard && panel.getAnimations().some(animation =>
                animation.transitionProperty === 'opacity');
            if (!reversing) {
                panel.removeAttribute('data-motion');
            }
            panel.toggleAttribute('data-entering', !keyboard);
            // Top-layer popovers retain the trigger's inherited theme variables.
            const host = panel.popover && !this.point ? this.trigger.parentElement : document.body;
            if (panel.parentElement !== host) {
                host.append(panel);
            }
            this.levels.push(level);
            panel.showPopover?.();
            panel.style.positionAnchor = '--qui-menu-' + this.getId();
            position(level, this.levels[depth - 1], this.point, this.getAttribute('placement'));
            if (!keyboard) {
                // Commit the starting style before enabling the entrance transition.
                if (!reversing) { void panel.offsetWidth; }
                panel.dataset.motion = 'pointer';
                delete panel.dataset.entering;
            }
            if (moveFocus || level.back.hidden === false) {
                const selected = !panel.classList.contains('qui-menu--actions') &&
                    level.rows.find(row => row.getAttribute('aria-checked') === 'true');
                focus(selected || level.rows[0] || panel);
            }
        },

        createLevel: function (depth) {
            const panel = document.createElement('div');
            const level = {panel, rows: [], keys: new Map()};
            this.panels[depth] = level;
            panel.hidden = true;
            if (depth === 0) {
                this.$Elm = panel;
                panel.dataset.quiid = this.getId();
                level.heading = document.createElement('div');
                level.heading.className = 'qui-menu__title';
                level.heading.setAttribute('aria-hidden', 'true');
            }
            panel.id = 'qui-menu-' + this.getId() + '-' + depth;
            panel.className = 'qui-menu qui-popover qui-popover--menu';
            if (this.getAttribute('menuClass')) {
                panel.classList.add(...this.getAttribute('menuClass').trim().split(/\s+/).filter(Boolean));
            }
            level.list = panel;
            const header = depth === 0 && this.getAttribute('header');
            if (header instanceof Element || header instanceof DocumentFragment) {
                level.header = document.createElement('div');
                level.header.className = 'qui-menu__header';
                const content = header instanceof HTMLTemplateElement ? header.content : header;
                level.header.append(content.cloneNode(true));
                level.list = document.createElement('div');
                level.list.className = 'qui-menu__actions';
                panel.append(level.header, level.list);
            }
            level.list.setAttribute('role', 'menu');
            panel.tabIndex = -1;
            if (typeof panel.showPopover === 'function') {
                panel.popover = 'manual';
            }
            const width = this.getAttribute('width');
            if (width) {
                panel.style.width = typeof width === 'number' ? width + 'px' : width;
            }
            const back = document.createElement('button');
            back.type = 'button';
            back.className = 'qui-popover__item';
            back.setAttribute('role', 'menuitem');
            back.tabIndex = -1;
            back.textContent = this.getAttribute('backLabel') ||
                (document.documentElement.lang.startsWith('de') ? '← Zurück' : '← Back');
            back.hidden = true;
            back.addEventListener('click', () => this.leaveLevel());
            level.back = back;
            level.list.append(back);
            panel.addEventListener('keydown', event => this.handleKey(level, event));
            panel.addEventListener('pointerenter', () => clearTimeout(this.hoverTimer));
            return level;
        },

        renderItems: function (level, items) {
            const {panel} = level;
            level.items = items;
            level.revision = items.revision;
            level.rows = [];
            level.keys.clear();
            level.list.replaceChildren(level.back);
            if (level.heading) { panel.prepend(level.heading); }
            const visible = items.visible();
            panel.classList.toggle('qui-menu--actions', visible.some(item => !item.separator && !('checked' in item)));
            const keys = new Map();
            for (const item of visible) {
                const key = item.shortcut?.toLowerCase();
                if (key && /^\p{L}$/u.test(key)) {
                    keys.set(key, keys.has(key) ? null : item);
                }
            }
            for (const item of visible) {
                if (item.separator) {
                    const separator = document.createElement('div');
                    separator.setAttribute('role', 'separator');
                    level.list.append(separator);
                    continue;
                }
                const row = this.createRow(level, item, keys);
                if (item.companion) {
                    const group = document.createElement('div');
                    group.className = 'qui-menu__action-group';
                    const companion = document.createElement('span');
                    companion.className = 'qui-menu__companion';
                    companion.id = panel.id + '-companion-' + level.rows.length;
                    companion.textContent = item.companion;
                    row.setAttribute('aria-describedby', companion.id);
                    group.append(companion, row);
                    level.list.append(group);
                } else {
                    level.list.append(row);
                }
                level.rows.push(row);
            }
        },

        createRow: function (level, item, keys) {
            const row = document.createElement(item.href && !item.disabled ? 'a' : 'button');
            if (row.tagName === 'A') {
                row.href = item.href;
            } else {
                row.type = 'button';
            }
            row.className = 'qui-popover__item';
            if (item.state) {
                row.dataset.state = item.state;
            }
            if (item.className) {
                row.classList.add(...item.className.trim().split(/\s+/).filter(Boolean));
            }
            row.tabIndex = -1;
            row.setAttribute('role', 'checked' in item ? 'menuitemradio' : 'menuitem');
            if (item.icon) {
                row.append(icon(item.icon, 'qui-popover__icon'));
            }
            const label = document.createElement('span');
            if (item.labelClass) { label.className = item.labelClass; }
            label.classList.add('qui-menu__label');
            label.textContent = item.label;
            row.append(label);
            if ('checked' in item) {
                row.setAttribute('aria-checked', String(Boolean(item.checked)));
                const check = icon(item.indicator, 'qui-popover__indicator');
                check.classList.add('qui-popover__icon');
                if (!item.indicator) { check.textContent = '✓'; }
                row.append(check);
            }
            if (item.disabled) {
                row.setAttribute('aria-disabled', 'true');
            }
            const key = item.shortcut?.toLowerCase();
            if (keys.get(key) === item) {
                const hint = icon('', 'qui-menu__shortcut');
                hint.textContent = item.shortcut;
                row.append(hint);
                row.setAttribute('aria-keyshortcuts', item.shortcut);
                const scope = this.getAttribute('shortcutLabel') ||
                    (document.documentElement.lang.startsWith('de') ? 'Kürzel in diesem Menü' : 'Shortcut in this menu');
                row.setAttribute('aria-description', scope + ': ' + item.shortcut);
                level.keys.set(key, row);
            }
            if (item.submenu) {
                row.setAttribute('aria-label', item.label);
                row.setAttribute('aria-haspopup', 'menu');
                row.setAttribute('aria-expanded', 'false');
                const arrow = icon('', 'qui-menu__arrow');
                row.append(arrow);
            }
            const depth = this.levels.length;
            const expand = (keyboard, moveFocus) => {
                if (item.disabled) {
                    return;
                }
                if (this.levels[depth + 1]?.anchor === row) {
                    if (moveFocus) {
                        focus(this.levels[depth + 1].rows[0]);
                    }
                    return;
                }
                this.trim(depth + 1);
                if (item.submenu) {
                    this.showLevel(item.submenu, row, keyboard, moveFocus);
                }
            };
            const scheduleHover = () => {
                clearTimeout(this.hoverTimer);
                this.hoverTimer = setTimeout(() => expand(false, false), 180);
            };
            row.addEventListener('pointerenter', event => {
                clearTimeout(this.hoverTimer);
                if (event.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) {
                    scheduleHover();
                }
            });
            row.addEventListener('pointermove', event => {
                const child = this.levels[depth + 1];
                if (event.pointerType !== 'mouse' || !event.movementX || !child || child.anchor === row) {
                    return;
                }
                // A diagonal route may cross a sibling before reaching the open panel.
                const bounds = child.panel.getBoundingClientRect();
                const edge = event.movementX > 0 ? bounds.left : bounds.right;
                const steps = (edge - event.clientX) / event.movementX;
                const arrivalY = event.clientY + steps * event.movementY;
                if (steps > 0 && arrivalY >= bounds.top && arrivalY <= bounds.bottom) {
                    scheduleHover();
                }
            });
            row.addEventListener('pointerleave', () => clearTimeout(this.hoverTimer));
            row.addEventListener('click', event => {
                clearTimeout(this.hoverTimer);
                if (item.disabled) {
                    event.preventDefault();
                } else if (item.submenu) {
                    expand(!event.detail, true);
                } else {
                    this.close(!item.opensDialog);
                    item.onSelect?.(item, event);
                }
            });
            return row;
        },

        handleKey: function (level, event) {
            clearTimeout(this.hoverTimer);
            if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) {
                return;
            }
            const rows = level.back.hidden ? level.rows : [level.back, ...level.rows];
            const index = rows.indexOf(document.activeElement);
            // Keyboard interactions always settle immediately, including Escape.
            for (const active of this.levels) {
                active.panel.removeAttribute('data-motion');
            }
            const key = event.key;
            let target;
            switch (key) {
                case 'ArrowDown': target = rows[(index + 1) % rows.length]; break;
                case 'ArrowUp': target = rows[(index - 1 + rows.length) % rows.length]; break;
                case 'Home': target = rows[0]; break;
                case 'End': target = rows.at(-1); break;
                case 'ArrowRight':
                    if (rows[index]?.hasAttribute('aria-haspopup')) { rows[index].click(); }
                    break;
                case 'ArrowLeft':
                case 'Escape':
                    if (this.levels.length > 1) { this.leaveLevel(); }
                    else if (key === 'Escape') { this.close(); }
                    break;
                case 'Tab':
                    this.close();
                    return;
                case ' ':
                    rows[index]?.click();
                    break;
                default:
                    if (!level.keys.has(key.toLowerCase())) { return; }
                    level.keys.get(key.toLowerCase()).click();
            }
            event.preventDefault();
            event.stopPropagation();
            if (target) {
                this.trim(this.levels.indexOf(level) + 1);
                focus(target);
            }
        },

        reposition: function () {
            this.levels.forEach((level, index) => {
                level.panel.style.visibility = '';
                level.panel.inert = false;
                position(level, this.levels[index - 1], this.point, this.getAttribute('placement'));
            });
        },

        leaveLevel: function () {
            const {anchor} = this.levels.at(-1);
            this.trim(this.levels.length - 1);
            focus(anchor);
        },

        trim: function (length) {
            clearTimeout(this.hoverTimer);
            while (this.levels.length > length) {
                const {panel, anchor} = this.levels.pop();
                // The native exit can outlive the trigger's anchor name. Keep the
                // resolved viewport position (offsets exclude the entry transform).
                if (panel.dataset.motion && panel.classList.contains('qui-menu--anchored')) {
                    const x = panel.offsetLeft;
                    const y = panel.offsetTop;
                    panel.classList.remove('qui-menu--anchored');
                    panel.style.left = x + 'px';
                    panel.style.top = y + 'px';
                }
                panel.inert = true;
                panel.setAttribute('aria-hidden', 'true');
                if (typeof panel.hidePopover === 'function') {
                    panel.hidePopover();
                } else {
                    panel.hidden = true;
                }
                anchor.setAttribute('aria-expanded', 'false');
                anchor.removeAttribute('aria-controls');
                const parent = this.levels.at(-1);
                if (parent) {
                    parent.panel.inert = false;
                    parent.panel.style.visibility = '';
                }
            }
        },

        close: function (restoreFocus = true) {
            if (!this.trigger) { return; }
            const trigger = this.trigger;
            this.session.abort();
            this.trim(0);
            trigger.style.anchorName = this.previousAnchor || '';
            this.trigger = null;
            if (restoreFocus) { focus(trigger); }
            this.fireEvent('close', [this, trigger]);
        },

        destroy: function () {
            this.close(false);
            for (const [trigger, binding] of this.bindings) {
                binding.controller.abort();
                if (binding.includeInTabOrder && trigger.tabIndex === 0) { trigger.tabIndex = -1; }
                trigger.removeAttribute('aria-haspopup');
                trigger.removeAttribute('aria-expanded');
            }
            this.bindings.clear();
            this.panels.forEach(level => level.panel.remove());
            this.panels = [];
            this.parent();
        }
    });
});
