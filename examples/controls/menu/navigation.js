require(['qui/controls/menu/Menu'], function (Menu) {
    const find = name => document.querySelector('[data-name="' + name + '"]');
    const showAccountAction = item => { find('account-result').textContent = 'Beispielaktion: ' + item.label; };

    const account = new Menu({
        label: 'Konto von Nora Weber',
        header: document.getElementById('account-header'),
        menuClass: 'demo-account-menu'
    });
    account.addItem({label: 'Mein Profil', icon: 'icon-user', onSelect: showAccountAction});
    account.addItem({label: 'Meine Dateien', icon: 'icon-folder-open', href: '#files'});
    account.addItem({label: 'Einstellungen', icon: 'icon-cog', onSelect: showAccountAction});
    account.addSeparator();
    account.addItem({label: 'Abmelden', icon: 'icon-signout', state: 'danger', onSelect: showAccountAction});
    account.bind(find('account'));

    const guest = new Menu({label: 'Gastmenü', menuClass: 'demo-guest-menu'});
    guest.addItem({label: 'Anmelden', className: 'demo-login', onSelect: showAccountAction});
    guest.addItem({
        label: 'Registrieren', companion: 'Noch kein Konto?', className: 'qui-popover__text-link',
        href: '#registrierung', onSelect: showAccountAction
    });
    guest.bind(find('guest'));

    const approvals = new Menu({
        label: 'Freigaben', header: document.getElementById('approval-header'), menuClass: 'demo-approval-menu'
    });
    for (const label of ['Offene Beiträge ansehen', 'Freigabeprotokoll öffnen']) {
        approvals.addItem({label, onSelect: item => { find('approval-result').textContent = 'Beispielaktion: ' + item.label; }});
    }
    approvals.bind(find('approvals'));
});
