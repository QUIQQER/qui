---
name: quiqqer_qui_action_menu
description: Use when building or adapting a popover action menu, dropdown of links or choices, right-click context menu, or nested button menu in a QUIQQER interface. Covers the shared QUI menu for keyboard, pointer and touch input.
category: developer
---

# Add an action menu with QUI

Use the AMD module `qui/controls/menu/Menu` for a popup list of actions, links or selectable options. It handles placement, nested levels, keyboard navigation and focus. A native select suits a form field, and a dialog suits a form with several inputs. Preserve the public API when working with existing legacy ContextMenu integrations.

## Bind a menu to a button

This example uses a labelled `<button type="button" data-name="file-actions">`. Obtain production labels from the package locale and use the project's actual destination for the help link.

```javascript
require(['qui/controls/menu/Menu'], function (Menu) {
    const trigger = document.querySelector('[data-name="file-actions"]');
    const menu = new Menu({label: 'File actions', menuClass: 'file-actions-menu'});

    menu.addItem({id: 'help', label: 'Help', href: '/help'});
    menu.addSeparator();
    menu.addItem({id: 'print', label: 'Print', onSelect: () => window.print()});
    menu.bind(trigger);
});
```

- Set `href` for a real link or provide `onSelect` for a button action. For an action that opens a dialog, set `opensDialog: true` and have the dialog take focus and return it to the trigger on close. An existing QUI button also works with `bind`. Call `menu.destroy()` when its owning control is removed.
- Add permitted entries in display order. `addSubmenu({label})` returns the child level. For selection items, set `checked` and keep the selected value in the caller. Use `disabled` for an unavailable action and `state: 'danger'` for a destructive action such as Delete.
- Use `onBeforeOpen(items, trigger)` for synchronous changes to a temporary copy on each opening. Add permanent items to the menu itself. Stable item IDs let extensions use `items.insertAfter(id, item)`.
- For a filename, supply `title` as text or as a function of the trigger. For an avatar, name or status, pass a non-interactive DOM element, template or fragment as `header`. Escape user data in templates or insert it with `textContent`. Use `companion` for text beside an action, `className` to style the action element and `menuClass` to style the menu surface, for example to set `--qui-popover-gap`.

## Context menus and working examples

On a focusable row, handle `contextmenu` with `event.preventDefault()` and `menu.open(row, {x: event.clientX, y: event.clientY})`. For Shift+F10 or the Context Menu key, call `menu.open(row)`. Bind a visible actions button to the same menu for touch. Check a nested level with the arrow keys and use Escape to verify that focus returns to its trigger.

- [Interactive menu page](../../examples/controls/menu/index.html) — open `/packages/bin/qui/examples/controls/menu/index.html` in a QUIQQER installation.
- [File actions](../../examples/controls/menu/example.js) — native and QUI buttons, right-click, shortcut keys, selection and nested levels.
- [Navigation examples](../../examples/controls/menu/navigation.js) — guest actions, an account menu with avatar, and a custom informational header.
- [Render the Frontend Users account icon in PHP and Smarty](https://dev.quiqqer.com/quiqqer/frontend-users/-/blob/next-2.x/docs/account-icon.md#template-integration) to use the current session's identity and permitted account links in a template.
- [API reference](../../qui/controls/menu/Menu.md) — options, extension points, appearance, placement and focus.
