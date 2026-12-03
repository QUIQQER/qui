require(['qui/controls/menu/Menu', 'qui/controls/buttons/Button'], function (Menu, Button) {
    const find = name => document.querySelector('[data-name="' + name + '"]');
    const report = item => { find('result').textContent = item.label; };
    const fileTitle = trigger => trigger.closest('tr')?.querySelector('.filename')?.textContent;
    const menu = new Menu({
        label: 'Dateiaktionen',
        title: fileTitle,
        onBeforeOpen(items) {
            items.insertAfter('source', {label: 'Dateiinformationen', icon: 'icon-info-sign', shortcut: 'I', onSelect: report});
        }
    });

    menu.addItem({id: 'source', label: 'Beispielcode öffnen', icon: 'icon-code', href: 'example.js'});
    const exportMenu = menu.addSubmenu({label: 'Exportieren', icon: 'icon-share'});
    const formats = exportMenu.addSubmenu({label: 'Dateiformat auswählen', icon: 'icon-copy'});
    for (const label of ['PDF', 'HTML']) {
        const option = formats.addItem({
            label,
            checked: label === 'PDF',
            onSelect() {
                for (const entry of formats.entries) {
                    entry.checked = entry === option;
                }
                report(option);
            }
        });
    }
    exportMenu.addItem({label: 'Vollständigen Redaktionsplan einschließlich aller Anhänge herunterladen', icon: 'icon-download', onSelect: report});
    menu.addSeparator();
    menu.addItem({label: 'Archivieren', icon: 'icon-archive', shortcut: 'A', onSelect: report});
    menu.addItem({label: 'Ausdrucken', icon: 'icon-print', shortcut: 'A', onSelect: report});
    menu.addItem({label: 'Löschen', icon: 'icon-trash', shortcut: 'L', state: 'danger', disabled: true});
    menu.bind(find('actions'));

    const button = new Button({text: 'QUI-Button'}).inject(find('quiButton'));
    menu.bind(button);

    const note = new Menu({title: fileTitle});
    for (const label of ['Lesen', 'Umbenennen', 'Duplizieren']) {
        note.addItem({label, onSelect: report});
    }

    const photo = new Menu({title: fileTitle, menuClass: 'photo-actions'});
    photo.addItem({label: 'Vorschau', icon: 'icon-eye-open', shortcut: 'V', onSelect: report});
    photo.addItem({label: 'Kopieren', icon: 'icon-copy', shortcut: 'K', onSelect: report});
    photo.addItem({label: 'Löschen', icon: 'icon-trash', shortcut: 'L', state: 'danger', onSelect: report});

    const archive = new Menu({title: fileTitle});
    const extract = archive.addSubmenu({label: 'Entpacken', icon: 'icon-folder-open'});
    extract.addItem({label: 'Hier entpacken', onSelect: report});
    extract.addItem({label: 'In neuen Ordner entpacken', onSelect: report});
    const share = archive.addSubmenu({label: 'Weitergeben', icon: 'icon-share'});
    share.addItem({label: 'Link kopieren', onSelect: report});
    share.addItem({label: 'Per E-Mail senden', onSelect: report});
    const versions = archive.addSubmenu({label: 'Versionen', icon: 'icon-time'});
    versions.addItem({label: 'Aktuelle Version ansehen', onSelect: report});
    const restore = versions.addSubmenu({label: 'Frühere Version aus dem Redaktionsarchiv wiederherstellen', icon: 'icon-undo', shortcut: 'W'});
    const year = restore.addSubmenu({label: 'Nach Jahr auswählen'});
    for (const label of ['2026', '2025', '2024']) {
        year.addItem({label, onSelect: report});
    }

    const menus = {document: menu, note, photo, archive};
    for (const row of document.querySelectorAll('tr[data-menu]')) {
        const fileMenu = menus[row.dataset.menu];
        fileMenu.bind(row.querySelector('.file-actions'));
        row.addEventListener('contextmenu', event => {
            event.preventDefault();
            fileMenu.open(row, {x: event.clientX, y: event.clientY});
        });
        row.addEventListener('keydown', event => {
            if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                event.preventDefault();
                fileMenu.open(row);
            }
        });
    }
});
