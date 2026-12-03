const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let Items;
const source = fs.readFileSync(path.join(__dirname, '../../qui/controls/menu/Items.js'), 'utf8');
vm.runInNewContext(source, {define: (_name, _deps, factory) => { Items = factory(); }});

test('visible items retain order and collapse separators across hidden entries', () => {
    const menu = new Items();
    menu.addSeparator();
    const first = menu.addItem({id: 'first'});
    menu.addSeparator();
    menu.addItem({id: 'hidden', hidden: true});
    menu.addSeparator();
    menu.addItem({id: 'last'});
    menu.addSeparator();
    assert.equal(menu.insertAfter('missing', {id: 'unwanted'}), false);
    menu.insertAfter('first', {id: 'inserted'});
    first.disabled = true;
    const entries = Array.from(menu.visible(), item => item.id || '|');
    assert.deepEqual(entries, ['first', 'inserted', '|', 'last']);
    assert.equal(menu.visible()[0].disabled, true);
});

test('before-open copies isolate temporary entries and changes at every level', () => {
    const menu = new Items();
    const nested = menu.addSubmenu({label: 'Export'}).addSubmenu({label: 'Format'});
    nested.addItem({id: 'pdf', checked: true});
    for (let i = 0; i < 2; i++) {
        const opening = menu.copy();
        const level = opening.entries[0].submenu.entries[0].submenu;
        level.entries[0].checked = false;
        level.insertAfter('pdf', {id: 'html'});
        assert.equal(level.visible().length, 2);
    }
    assert.equal(nested.visible().length, 1);
    assert.equal(nested.entries[0].checked, true);
});
