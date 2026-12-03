# Action and selection menus

Load `qui/controls/menu/Menu` for new integrations. Existing context menu and
QUI button dropdown integrations retain their existing APIs.

    const menu = new Menu({label: 'Account', header: document.querySelector('#account-header')});
    const profile = menu.addItem({id: 'profile', label: 'Profile', href: profileUrl});
    menu.addSeparator();
    menu.addItem({label: 'Sign out', state: 'danger', opensDialog: true, onSelect: openLogout});
    menu.bind(button);

A native button or an independently created QUI button can trigger the same
menu. Make the trigger keyboard accessible. For a context menu prevent the
native contextmenu event and call `open(row, {x, y})` with client coordinates.
For Shift+F10 or ContextMenu call `open(row)`. The row receives focus on Escape.
For touch, give each file or media tile a visible actions button and bind it
with `menu.bind(button)`. The view chooses its trigger so taps on the file
itself can retain their usual behavior.
`close()` restores focus, `close(false)` leaves it with the caller.
Call `destroy()` when removing the control.

Set `placement: 'top'` to prefer the space above a bound button when it fits.

Use the optional `title` for context such as a filename. Pass a string or a
function of the trigger, evaluated each time the root opens. Return an empty
string to omit the heading. `menu.setTitle(title)` changes it for the next
opening. The menu exposes the full text as its accessible name and displays
up to two lines above the actions. Use `--qui-menu-hint-spacing` to adjust the
extra space before shortcut letters, submenu arrows and selection marks.

Pass an informational DOM element, a `<template>` or a DocumentFragment as
`header`. Its cloned contents appear above the navigable action list. Supply
non-interactive markup and escape user data when generating the template.

Use multiple space-separated action classes in `className`, for example
`'btn btn-primary'`. With `companion: 'No account yet?'` the caption and
the action are siblings in `.qui-menu__action-group`. Style the caption via
`.qui-menu__companion`, or stack the group with `flex-direction: column`.
Only the link or button enters the keyboard sequence.
For a regular text link, pass `className: 'qui-popover__text-link'` with
`href`. The link uses the site's anchor and hover styles and retains the
menu's visible keyboard focus.

The returned item is editable, for example `profile.disabled = true`. Changes
take effect on the next opening. Use `hidden` to omit an item, `shortcut` for
a letter scoped to its level, and `checked` for a radio option. The caller
owns the selected value. A dialog action uses `opensDialog: true` and manages
focus, including returning to the trigger on cancellation. `icon` can be a
class string or an icon element to clone.

Use `state: 'danger'` for destructive entries. It can be combined with
`disabled: true`, which dims the row and blocks activation. Other state names
are exposed as `data-state` on the item for application-specific CSS.
Override `--qui-popover-item-color--danger`, `--qui-popover-item-bgColor--danger-hover` or `--qui-popover-focus-color`
to customize these colors. All levels share the popover font and spacing.

`addSubmenu({label})` returns the child level. All levels provide addItem,
addSubmenu, addSeparator and insertAfter. Missing insertion targets return
false. The synchronous `onBeforeOpen(items, trigger)` receives a temporary
copy of the tree. Populate permanent items outside that hook. For translated
navigation hints pass `backLabel` and `shortcutLabel`.

Use `menuClass` on a menu and `className` or `labelClass` on an entry to
preserve application-specific styling. An optional `indicator` element
replaces the default radio checkmark.

Set `--qui-popover-gap` on the surface for the distance to the trigger
(default 6px). Native anchor positioning and the fallback resolve CSS lengths
in the same context. Use `--qui-popover-row-gap` for space between rows.
Both hooks support their corresponding `--theme--qui-popover-*` fallback.

Set `width` in CSS units (numbers are pixels), or theme every surface with
`--qui-popover-width`. Public appearance hooks live in Popover.css.
See the [interactive example](../../../examples/controls/menu/index.html).
For a step-by-step integration example, see the [QUI action menu developer skill](../../../skills/developer/quiqqer_qui_action_menu.md).
