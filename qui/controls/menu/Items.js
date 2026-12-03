/** Ordered entries of one menu level. */
define('qui/controls/menu/Items', [], function () {
    'use strict';

    return class Items {
        constructor() {
            this.entries = [];
            this.revision = 0;
        }

        editable(options) {
            // Callers can edit returned items directly. Reuse an unchanged level on reopen.
            this.revision++;
            return new Proxy({...options}, {
                set: (entry, key, value) => {
                    if (entry[key] !== value) {
                        this.revision++;
                        entry[key] = value;
                    }
                    return true;
                },
                deleteProperty: (entry, key) => {
                    this.revision++;
                    return delete entry[key];
                }
            });
        }

        addItem(options) {
            const item = this.editable(options);
            this.entries.push(item);
            return item;
        }

        addSeparator() {
            this.addItem({separator: true});
        }

        addSubmenu(options) {
            const submenu = new Items();
            this.addItem({...options, submenu});
            return submenu;
        }

        insertAfter(id, options) {
            const index = this.entries.findIndex(item => item.id === id);
            if (!id || index < 0) {
                return false;
            }
            const item = this.editable(options);
            this.entries.splice(index + 1, 0, item);
            return item;
        }

        copy() {
            const copy = new Items();
            for (const item of this.entries) {
                const entry = copy.addItem(item);
                if (item.submenu) {
                    entry.submenu = item.submenu.copy();
                }
            }
            return copy;
        }

        visible() {
            const result = [];
            let separator = false;

            for (const item of this.entries) {
                if (item.hidden) {
                    continue;
                }
                if (item.separator) {
                    separator = result.length > 0;
                    continue;
                }
                if (separator) {
                    result.push({separator: true});
                    separator = false;
                }
                result.push(item);
            }
            return result;
        }
    };
});
