# qui/controls/windows/Popup

A popup opens in the center of the viewport and adapts to smaller screens. Pass content when creating it or populate it after opening.

[Popup example source](../../../examples/controls/windows/popup.js)

## Open a popup

```javascript
require(['qui/controls/windows/Popup'], function (Popup) {
    new Popup({content: 'Your changes have been saved.'}).open();
});
```

## Options

| Option | Purpose |
|---|---|
| `maxWidth`, `maxHeight` | Maximum dimensions in CSS pixels. The viewport limits both dimensions on smaller screens. With automatic sizing, `maxHeight: false` uses the viewport height as the limit. |
| `content` | Initial HTML string. Use `setContent(html)` for content that arrives later. |
| `title`, `icon` | Title bar text and optional icon (a Font Awesome class or an image path). |
| `class` | Additional CSS classes for the popup. |
| `buttons` | Show the bottom button bar. Defaults to `true`. |
| `closeButton`, `closeButtonText` | Show the footer close button and customize its label. The button is visible by default. |
| `titleCloseButton` | Show the close button in the title bar. Defaults to `true`. |
| `backgroundClosable` | Close the popup when the user clicks its backdrop. Defaults to `true`. |

### autoresize {boolean}

With `autoresize: true`, the popup follows the height of asynchronously loaded
content. It opens at the measured height and hides its scrollbars during height
animations. Scrolling is available once the content exceeds the final height.
The viewport height and a configured `maxHeight` cap its size.
Automatic sizing is disabled by default.

### autoResizeShrinkTolerance {number}

With automatic sizing enabled, this option controls how many CSS pixels of spare
height the popup can keep. The default is `0`. The reference is the displayed
height. For example, a 500 px popup with a tolerance of `50` stays 500 px tall
when the content needs 450 px. At 449 px it shrinks to 449 px. If the content
needs more than 500 px, the popup grows up to its configured limits.

Use this for an asynchronously loaded form when the opening height is already
a close estimate. To resume exact sizing before a change of view, reset the
option before replacing the content.

```javascript
popup.setAttribute('autoResizeShrinkTolerance', 0);
```

## Methods

- `open()` and `close()` open and close the popup.
- `getContent()` returns the content DOM element. `setContent(html)` replaces its contents.
- `addButton(element)` inserts a MooTools element or QUI button into the bottom button bar after the popup has created it.
- `openSheet(callback)` opens a sheet inside the popup and passes its content element and the sheet to the callback.

```javascript
require(['qui/controls/windows/Popup'], function (Popup) {
    const popup = new Popup({content: 'Print this summary?'});
    popup.open(function () {
        popup.addButton(new Element('button', {
            type: 'button',
            text: 'Print',
            events: {click: () => window.print()}
        }));
    });
});
```
