describe('qui/controls/menu/Menu', function () {
    'use strict';

    let menu;
    let trigger;

    beforeEach(function (done) {
        trigger = document.createElement('button');
        document.body.append(trigger);
        require(['qui/controls/menu/Menu'], function (Menu) {
            menu = new Menu({label: 'Actions'});
            menu.bind(trigger);
            done();
        });
    });

    afterEach(function () {
        menu.destroy();
        trigger.remove();
    });

    function press(key) {
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
            key, bubbles: true, cancelable: true
        }));
    }

    it('fades out at the resolved anchor position after an outside click', async function () {
        trigger.style.cssText = 'position:fixed;left:45vw;top:40vh';
        menu.addItem({label: 'Open'});
        trigger.dispatchEvent(new MouseEvent('click', {detail: 1, bubbles: true}));
        const panel = menu.getElm();
        await Promise.all(panel.getAnimations().map(animation => animation.finished));
        const start = panel.getBoundingClientRect();
        document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        // Browsers with discrete popover exits still paint the panel for several frames.
        const deadline = performance.now() + 1000;
        while (panel.getClientRects().length && performance.now() < deadline) {
            const box = panel.getBoundingClientRect();
            expect(Math.abs(box.left - start.left)).toBeLessThan(2);
            expect(Math.abs(box.top - start.top)).toBeLessThan(2);
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        expect(panel.getClientRects().length).toBe(0);
    });

    it('keeps informational content outside the action list and focuses only actions', function () {
        const header = document.createElement('template');
        header.content.append(document.createTextNode('Account details'));
        menu.setAttribute('header', header);
        menu.addItem({label: 'Sign in', className: 'btn btn-primary'});
        menu.addItem({label: 'Register', companion: 'No account yet?', href: '#register'});
        trigger.click();
        const panel = menu.getElm();
        const list = panel.querySelector('[role="menu"]');
        expect(panel.querySelector('.qui-menu__header').textContent).toBe('Account details');
        expect(list.contains(panel.querySelector('.qui-menu__header'))).toBe(false);
        expect(document.activeElement.matches('button.btn.btn-primary')).toBe(true);
        press('ArrowDown');
        expect(document.activeElement.matches('a[href="#register"]')).toBe(true);
        expect(document.activeElement.contains(panel.querySelector('.qui-menu__companion'))).toBe(false);
        press('ArrowDown');
        expect(document.activeElement.textContent).toBe('Sign in');
        press('Escape');
        expect(document.activeElement).toBe(trigger);
    });

    it('resolves a rem gap equally for anchor positioning and the fallback', function () {
        trigger.style.cssText = 'position:fixed;left:45vw;top:40vh';
        menu.addItem({label: 'Open'});
        const panel = menu.getElm();
        panel.style.setProperty('--qui-popover-gap', '1.5rem');
        const gap = 1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize);
        for (const fallback of [false, true]) {
            if (fallback) {
                menu.setAttribute('placement', 'top');
            }
            trigger.click();
            const rect = panel.getBoundingClientRect();
            const button = trigger.getBoundingClientRect();
            const distance = fallback ? button.top - rect.bottom : rect.top - button.bottom;
            expect(Math.abs(distance - gap)).toBeLessThan(1);
            press('Escape');
        }
    });

    it('updates the optional title when reopening the same rows for a different file', function () {
        menu.addItem({label: 'Open'});
        menu.setTitle(button => button.dataset.filename);
        for (const filename of ['Note.txt', 'Draft <revision>.txt', '']) {
            trigger.dataset.filename = filename;
            trigger.click();
            const panel = menu.getElm();
            const heading = panel.querySelector('.qui-menu__title');
            expect(heading.hidden).toBe(!filename);
            expect(heading.textContent).toBe(filename);
            expect(panel.getAttribute('aria-label')).toBe(filename || 'Actions');
            expect(document.activeElement.textContent).toBe('Open');
            press('Escape');
        }
    });

    it('preserves entry state across an edit and dims disabled destructive actions', function () {
        const run = jasmine.createSpy('delete');
        const item = menu.addItem({label: 'Delete', state: 'danger', disabled: true, onSelect: run});
        trigger.click();
        const row = document.activeElement;
        expect(row.dataset.state).toBe('danger');
        expect(Number(getComputedStyle(row).opacity)).toBeLessThan(1);
        row.click();
        expect(run).not.toHaveBeenCalled();
        press('Escape');
        item.disabled = false;
        trigger.click();
        expect(document.activeElement.dataset.state).toBe('danger');
        expect(getComputedStyle(document.activeElement).opacity).toBe('1');
        document.activeElement.click();
        expect(run).toHaveBeenCalledTimes(1);
    });

    it('opens three levels and returns focus one level at a time', function () {
        menu.addSubmenu({label: 'Export'}).addSubmenu({label: 'Format'}).addItem({label: 'PDF'});
        trigger.click();
        expect(document.activeElement.textContent).toBe('Export');
        press('ArrowRight');
        expect(document.activeElement.textContent).toBe('Format');
        press('ArrowRight');
        expect(document.activeElement.textContent).toBe('PDF');
        press('Escape');
        expect(document.activeElement.textContent).toBe('Format');
        press('Escape');
        expect(document.activeElement.textContent).toBe('Export');
        press('Escape');
        expect(document.activeElement).toBe(trigger);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('keeps the existing QUI button dropdown independent', async function () {
        const Button = await new Promise(resolve => require(['qui/controls/buttons/Button'], resolve));
        const legacyButton = new Button({text: 'Legacy'}).inject(document.body);
        try {
            const legacyMenu = await new Promise(resolve => legacyButton.getContextMenu(resolve));
            legacyButton.appendChild({text: 'Legacy action'});
            legacyButton.getElm().click();
            expect(legacyMenu.isHidden()).toBe(false);
            expect(document.activeElement).toBe(legacyButton.getElm());

            menu.addItem({label: 'New action'});
            trigger.click();
            QUI.hideContextMenus();
            expect(legacyMenu.isHidden()).toBe(true);
            expect(trigger.getAttribute('aria-expanded')).toBe('true');
            expect(document.activeElement.textContent).toBe('New action');
        } finally {
            legacyButton.destroy();
        }
    });

    it('scopes letter shortcuts and reuses the rows until an item changes', function () {
        const callback = jasmine.createSpy('action');
        const options = {shortcut: 'A', onSelect: callback};
        menu.addItem({...options, label: 'Archive'});
        menu.addItem({...options, label: 'Assign'});
        const mutable = menu.addItem({label: 'Print', shortcut: 'P', disabled: true, onSelect: callback});
        trigger.click();
        const first = document.activeElement;
        press('A');
        press('p');
        expect(callback).not.toHaveBeenCalled();
        press('Escape');
        trigger.click();
        expect(document.activeElement).toBe(first);
        press('Escape');
        mutable.disabled = false;
        trigger.click();
        press('p');
        expect(callback).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(trigger);
    });
});
