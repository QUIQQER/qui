/**
 * A popup window
 *
 * @event onOpen [ self ]
 * @event onOpenBegin [ self ]
 * @event onClose [ self ]
 * @event onCloseBegin [ self ]
 * @event onCreate [ self ]
 * @event onResize [ self ]
 * @event onResizeBegin [ self ]
 */
var needle = [
    'qui/QUI',
    'qui/controls/Control',
    'qui/controls/utils/Background',
    'qui/controls/loader/Loader',
    'qui/Locale',
    'qui/utils/Controls',
    'qui/utils/Functions',
    'qui/utils/System',

    'qui/controls/windows/locale/de',
    'qui/controls/windows/locale/en',

    'css!qui/controls/windows/Popup.css'
];

if (!('QUI' in window) || !window.QUI.getAttribute('control-buttons-dont-load-css')) {
    needle.push('css!qui/controls/buttons/Button.css');
}


define('qui/controls/windows/Popup', needle, function(
    QUI,
    Control,
    Background,
    Loader,
    Locale,
    Utils,
    FunctionsUtils,
    SystemUtils
) {

    'use strict';

    function getTabStops(dialog) {
        const elements = Array.from(dialog.querySelectorAll(
            'a[href], area[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]'
        )).filter(element =>
            (element.tabIndex >= 0 || (element.isContentEditable && !element.hasAttribute('tabindex')))
            && !element.matches(':disabled')
            && !element.closest('[inert]')
            && element.getClientRects().length > 0
            && getComputedStyle(element).visibility === 'visible'
        );

        // A named radio group contributes one stop to the browser's tab order.
        const radios = elements.filter(element => element.type === 'radio' && element.name);
        const stops = elements.filter(element => {
            if (element.type !== 'radio' || !element.name) {
                return true;
            }

            const group = radios.filter(radio => radio.name === element.name && radio.form === element.form);
            return element === (group.find(radio => radio.checked) || group[0]);
        });

        // Native Tab visits positive indices first, preserving DOM order for ties.
        const order = element => element.tabIndex > 0 ? element.tabIndex : Number.MAX_SAFE_INTEGER;
        return stops.sort((a, b) => order(a) - order(b));
    }

    /**
     * @class qui/controls/windows/Popup
     *
     * @memberof! <global>
     */
    return new Class({

        Extends: Control,
        Type: 'qui/controls/windows/Popup',

        Binds: [
            'resize',
            'cancel',
            '$keepDialogFocus',
            '$dragMouseDown',
            '$dragMouseMove',
            '$dragMouseUp',
            '$resizeMouseDown',
            '$resizeMouseMove',
            '$resizeMouseUp'
        ],

        options: {
            maxWidth: 900,	// {integer} [optional]max width of the window
            maxHeight: 600,	// {integer} [optional]max height of the window
            autoresize: false, // Fit the content height; maxHeight: false limits it only to the viewport
            /**
             * With autoresize enabled, keep the displayed height when the spare space
             * is at most this many CSS pixels. A larger decrease fits the content
             * exactly. Growth, maxHeight and the viewport limit still apply.
             * Use this when a loading placeholder is slightly taller than the final
             * form. Set it back to 0 before a view change to resume normal shrinking.
             * @type {number}
             * @default 0
             */
            autoResizeShrinkTolerance: 0,
            content: false,	// {string} [optional] content of the window
            icon: false,	// {false|string} [optional] icon of the window
            title: false,	// {false|string} [optional] title of the window
            'class': false,
            backgroundClosable: true, // {bool} [optional] closes the window on click? standard = true

            // buttons
            buttons: true, // {bool} [optional] show the bottom button line
            closeButton: true, // {bool} show the close button
            closeButtonText: Locale.get('qui/controls/windows/Popup', 'btn.close'),
            titleCloseButton: true,  // {bool} show the title close button
            draggable: true,
            resizable: true   // works only with buttons: true
        },

        initialize: function(options) {
            this.parent(options);

            var self = this;

            this.$Elm = null;
            this.$Content = null;
            this.$Buttons = null;
            this.$FX = false;
            this.$opened = false;
            this.$scroll = false;
            this.$autoResizeObserver = null;
            this.$autoResizeFrame = null;
            this.$autoResizeActive = false;
            this.$autoResizeAnimating = false;
            this.$autoResizeSequence = 0;

            this.Background = new Background();
            this.Loader = new Loader();

            this.$draging = false;
            this.$dragStartMousePosX = false;
            this.$dragStartMousePosY = false;
            this.$dragStartElmPosX = false;
            this.$dragStartElmPosY = false;
            this.$dragMaxX = false;
            this.$dragMaxY = false;

            // button texts
            var closeText = QUI.getAttribute('control-windows-popup-closetext');

            if (this.getAttribute('closeButtonText')) {
                closeText = this.getAttribute('closeButtonText');
            }

            this.setAttribute('closeButtonText', closeText);

            this.$__scrollDelay = FunctionsUtils.debounce(function() {
                self.$scroll = false;
                self.$queueAutoResize();
            }, 300);

            this.$__scrollSpy = function() {
                if (this.$opened) {
                    self.$scroll = true;
                }
            };

            QUI.Windows.register(this);

            this.addEvents({
                onDestroy: function() {
                    self.$releaseDialogFocus();
                    self.$stopAutoResize();
                    self.Loader.destroy();
                    self.Background.destroy();
                }
            });
        },

        /**
         * Create the DOMNode Element
         *
         * @method qui/controls/windows/Popup#create
         * @return {HTMLElement}
         */
        create: function() {
            if (this.$Elm) {
                return this.$Elm;
            }

            var self = this;

            this.$Elm = new Element('div', {
                'class': 'qui-window-popup box',
                html: '<div class="qui-window-popup-title box">' +
                    '<div class="qui-window-popup-title-icon"></div>' +
                    '<div class="qui-window-popup-title-text"></div>' +
                    '</div>' +
                    '<div class="qui-window-popup-content box"></div>' +
                    '<div class="qui-window-popup-buttons box"></div>',
                role: 'dialog',
                'aria-modal': 'true',
                tabindex: -1,
                styles: {
                    opacity: 0
                }
            });

            this.$FX = moofx(this.$Elm);

            this.$Title = this.$Elm.getElement('.qui-window-popup-title');
            this.$Icon = this.$Elm.getElement('.qui-window-popup-title-icon');
            this.$TitleText = this.$Elm.getElement('.qui-window-popup-title-text');
            this.$Content = this.$Elm.getElement('.qui-window-popup-content');
            this.$Buttons = this.$Elm.getElement('.qui-window-popup-buttons');

            if (this.getAttribute('autoresize')) {
                // Keep getContent() intact, but let its height follow the content independently
                // of the scrollable area and the popup animation.
                const Scroll = document.createElement('div');
                Scroll.className = 'qui-window-popup-scroll';
                Scroll.dataset.name = 'scroll';
                this.$Content.before(Scroll);
                Scroll.append(this.$Content);
                this.$Elm.classList.add('qui-window-popup-autoresize');
            }

            this.$Content.setStyle('opacity', 0);

            if (this.getAttribute('draggable')) {
                this.$Title.setStyle('cursor', 'move');
                this.$Title.addEvents({
                    mousedown: this.$dragMouseDown
                });
            }

            if (this.getAttribute('titleCloseButton')) {
                new Element('button', {
                    name: 'close',
                    'aria-label': this.getAttribute('closeButtonText'),
                    'class': 'fa fa-close qui-window-popup-title-close',
                    events: {
                        click: function() {
                            self.cancel();
                        }
                    }
                }).inject(this.$Title);
            }

            // icon
            var path = this.getAttribute('icon');

            if (path && Utils.isFontAwesomeClass(path)) {
                this.$Icon.addClass(path);

            } else {
                if (path) {
                    new Element('img', {
                        src: path
                    }).inject(this.$Icon);
                }
            }

            // title
            if (this.getAttribute('title')) {
                this.$TitleText.set('html', this.getAttribute('title'));
            }

            if (!this.getAttribute('title') && !this.getAttribute('icon')) {
                this.$Title.setStyle('display', 'none');
            }

            // bottom buttons
            if (this.getAttribute('buttons')) {
                this.$Buttons.setStyles({
                    'float': 'left',
                    height: 50,
                    margin: '0 auto',
                    opacity: 0,
                    textAlign: 'center',
                    width: '100%'
                });

                if (this.getAttribute('closeButton')) {
                    var Submit = new Element('button', {
                        html: '<span>' + this.getAttribute('closeButtonText') + '</span>',
                        name: 'close',
                        'class': 'qui-button btn-red',
                        events: {
                            click: this.cancel
                        },
                        styles: {
                            display: 'inline',
                            'float': 'none',
                            width: 150,
                            textAlign: 'center'
                        }
                    });

                    Submit.inject(this.$Buttons);
                }
            } else {
                this.$Buttons.setStyle('display', 'none');
            }

            if (QUI.getAttribute('control-windows-cancel-no-button')) {
                this.$Buttons.getElement('[name="close"]').setStyle('display', 'none');
            }

            if (this.getAttribute('content')) {
                this.setContent(this.getAttribute('content'));
            }

            if (this.getAttribute('class')) {
                this.$Elm.addClass(this.getAttribute('class'));
            }

            this.Loader.inject(this.$Elm);

            var isTouch = (('ontouchstart' in window)
                || (navigator.maxTouchPoints > 0)
                || (navigator.msMaxTouchPoints > 0));

            if (this.getAttribute('resizable') && !isTouch) {
                new Element('div', {
                    html: '◢',
                    styles: {
                        bottom: 0,
                        color: '#bcbcbc',
                        cursor: 'se-resize',
                        height: 20,
                        lineHeight: 20,
                        position: 'absolute',
                        right: 2,
                        textAlign: 'center',
                        width: 16,
                        zIndex: 10
                    },
                    events: {
                        mousedown: this.$resizeMouseDown
                    }
                }).inject(this.$Elm);
            }

            this.fireEvent('create', [this]);

            return this.$Elm;
        },

        /**
         * Refresh the window
         *
         * @method qui/controls/windows/Popup#refresh
         */
        refresh: function() {
            // icon
            var path = this.getAttribute('icon');

            if (path && Utils.isFontAwesomeClass(path)) {
                this.$Icon.addClass(path);

            } else {
                if (path) {
                    this.$Icon.set('html', '');

                    new Element('img', {
                        src: path
                    }).inject(this.$Icon);
                }
            }

            // title
            if (this.getAttribute('title')) {
                this.$TitleText.set('html', this.getAttribute('title'));
            }

            if (!this.getAttribute('title') && !this.getAttribute('icon')) {
                this.$Title.setStyle('display', 'none');
            }

            this.$queueAutoResize();
        },

        /**
         * Open the popup
         *
         * @method qui/controls/windows/Popup#open
         *
         * @param {Function} [callback] - callback function
         * @return {Promise}
         */
        open: function(callback) {
            // Content windows may have captured their opener before asynchronous preparation.
            this.$contentOpener = this.$contentOpener || document.activeElement;
            this.Background.create();

            if (this.getAttribute('backgroundClosable')) {
                this.Background.getElm().addEvent(
                    'click',
                    this.cancel
                );
            }

            this.Background.show();
            this.inject(document.body);

            QUI.addEvent('resize', this.resize);

            window.addEvent('touchstart', this.$__scrollSpy);
            window.addEvent('touchend', this.$__scrollDelay);


            // touch body fix
            QUI.Windows.calcWindowSize();

            document.body.setStyles({
                width: document.body.getSize().x,
                minWidth: document.body.getSize().x
            });

            document.body.setStyles({
                overflow: 'hidden',
                position: 'absolute'
            });

            // ios 4 detection
            var ios = SystemUtils.iOSversion();

            if (ios) {
                document.body.setStyles({
                    overflow: 'hidden',
                    position: 'fixed',
                    top: document.body.getScroll().y * -1,
                    '-webkit-transform': 'translateZ(0)'
                });

                var Background = this.Background.getElm();

                Background.setStyle('opacity', 0);
                Background.setStyle('top', document.body.getStyle('top').toInt() * -1);

                moofx(this.Background.getElm()).animate({
                    opacity: 0.6
                });

            } else {
                new Fx.Scroll(document.body).set(0, document.body.getScroll().y);
            }

            this.$opened = true;

            this.getElm().setStyles({
                position: 'fixed',
                top: 0,
                width: this.getOpeningWidth()
            });

            const dialog = this.getElm();
            this.$openingDialog = dialog;
            if (!dialog.hasAttribute('aria-label')
                && !dialog.hasAttribute('aria-labelledby')
                && dialog.contains(this.$TitleText)
                && this.$TitleText.textContent.trim()
            ) {
                this.$TitleText.id = this.$TitleText.id || 'qui-popup-title-' + this.getId();
                dialog.setAttribute('aria-labelledby', this.$TitleText.id);
            }

            // Handle Tab after controls inside the dialog have processed their own keyboard events.
            document.addEventListener('keydown', this.$keepDialogFocus);
            if (!dialog.contains(document.activeElement)) {
                dialog.focus({preventScroll: true});
            }

            this.$startAutoResize();
            this.fireEvent('openBegin', [this]);

            return new Promise(function(resolve) {

                var execute = (function() {
                    if (this.$openingDialog !== dialog) {
                        resolve();
                        return;
                    }

                    this.resize(true, function() {
                        if (this.$openingDialog !== dialog || !dialog.isConnected) {
                            resolve();
                            return;
                        }

                        this.fireEvent('open', [this]);

                        if (typeof callback === 'function') {
                            callback();
                        }

                        resolve();

                    }.bind(this));
                }.bind(this));


                if (ios) {
                    // ios rendering bugs because of overflow hidden ... *sigh*
                    execute.delay(250, this);
                    return;
                }

                execute();

            }.bind(this));
        },

        /**
         * Resize the popup
         *
         * @method qui/controls/windows/Popup#resize
         * @param {Boolean} [withfx] - deprecated
         * @param {Function} [callback]
         * @return {Promise}
         */
        resize: function(withfx, callback) {
            if (!this.$Elm) {
                return Promise.resolve();
            }

            if (this.$scroll) {
                return Promise.resolve();
            }

            if (!this.$opened) {
                return this.open(callback);
            }

            const sequence = ++this.$autoResizeSequence;
            this.$autoResizeAnimating = this.getAttribute('autoresize');
            if (this.$autoResizeAnimating) {
                this.$Elm.classList.add('qui-window-popup--sizing');
            }
            this.fireEvent('resizeBegin', [this]);

            var self = this,
                doc_size = QUI.getWindowSize(),
                height = this.getOpeningHeight(),
                width = this.getOpeningWidth();

            var ios = SystemUtils.iOSversion();

            if (ios) {
                if (doc_size.y > QUI.getBodySize().y) {
                    doc_size.y = QUI.getBodySize().y;
                }
            }

            var top = (doc_size.y - height) / 2;
            var left = (doc_size.x - width) / 2;

            if (top < 0) {
                top = 0;
            }

            var pos = this.$Elm.getPosition(),
                size = this.$Elm.getSize();

            if (pos.x === 0) {
                this.$Elm.setStyle('left', left);
            }

            if (pos.y === 0 && top !== 0) {
                this.$Elm.setStyle('top', top - 50);
            }

            if (size.x === 0) {
                this.$Elm.setStyle('width', width);
            }

            // ios fix
            if (ios) {
                top = top + (document.body.getStyle('top').toInt() * -1);

                // background ios fix - orientation change
                var Background = this.Background.getElm();

                Background.setStyles({
                    top: document.body.getStyle('top').toInt() * -1,
                    width: doc_size.x
                });
            }

            // Fade in at the measured size. Later content changes can still animate.
            if (this.$autoResizeAnimating && !this.$Elm.style.height) {
                this.$Elm.setStyles({height, top, left});
            }

            // content height
            // var containerHeight = self.$Buttons.getSize().y + self.$Title.getSize().y;

            // self.$Content.setStyles({
            //     height: 'calc(100% - ' + containerHeight + 'px)'
            // });

            return new Promise(function(resolve) {
                var execute = false;

                this.$FX.animate({
                    height: height,
                    left: left,
                    opacity: 1,
                    top: top,
                    width: width
                }, {
                    duration: 200,
                    callback: function() {
                        execute = true;

                        // content height
                        // var content_height = self.$Elm.getSize().y -
                        //     self.$Buttons.getSize().y -
                        //     self.$Title.getSize().y;

                        self.$Content.setStyles({
                            // height : content_height,
                            opacity: null
                        });

                        self.$Buttons.setStyle('opacity', null);

                        self.fireEvent('resize', [self]);

                        if (typeof callback === 'function') {
                            callback();
                        }

                        resolve();
                    }
                });

                /**
                 * Fallback for a bug with moofx that does not execute the callback
                 * if the style of the element already matches the target values.
                 */
                setTimeout(function() {
                    if (!execute) {
                        if (typeof callback === 'function') {
                            callback();
                        }

                        resolve();
                    }
                }, 300);

            }.bind(this)).then(() => {
                if (sequence === this.$autoResizeSequence) {
                    this.$autoResizeAnimating = false;
                    this.$queueAutoResize();
                }
            });
        },

        $keepDialogFocus: function(event) {
            const dialog = this.$Elm;
            if (event.key !== 'Tab' || event.defaultPrevented || !dialog.contains(event.target)) {
                return;
            }

            const stops = getTabStops(dialog);
            const first = stops[0];
            const last = stops[stops.length - 1];
            const active = document.activeElement;
            const boundary = event.shiftKey ? first : last;

            if (!first || active === dialog || active === boundary) {
                event.preventDefault();
                const target = (event.shiftKey ? last : first) || dialog;
                target.focus({preventScroll: true});
            } else if (first.tabIndex > 0 && stops.includes(active)) {
                // Other popups or the page can have competing positive tab indices.
                event.preventDefault();
                const next = stops.indexOf(active) + (event.shiftKey ? -1 : 1);
                stops[next].focus();
            }
        },

        $releaseDialogFocus: function() {
            document.removeEventListener('keydown', this.$keepDialogFocus);
            const opener = this.$contentOpener;
            this.$contentOpener = null;
            if (opener?.isConnected && this.$Elm?.contains(document.activeElement)) {
                opener.focus({preventScroll: true});
            }
        },

        /**
         * Close the popup
         *
         * @method qui/controls/windows/Popup#close
         * @return {Promise}
         */
        close: function() {
            this.$openingDialog = null;
            this.$releaseDialogFocus();
            this.$stopAutoResize();

            QUI.removeEvent('resize', this.resize);

            window.removeEvent('touchstart', this.$__scrollSpy);
            window.removeEvent('touchend', this.$__scrollDelay);

            return new Promise(function(resolve) {
                if (!this.$Elm) {
                    this.$opened = false;
                    resolve();
                    return;
                }

                var self = this;

                this.fireEvent('closeBegin', [self]);

                this.$FX.animate({
                    top: this.$Elm.getPosition().y + 100,
                    opacity: 0
                }, {
                    duration: 200,
                    callback: function() {
                        self.$Elm.destroy();
                        self.$Elm = null;

                        self.Background.hide(function() {
                            self.Background.destroy();

                            self.$opened = false;
                            self.fireEvent('close', [self]);

                            resolve();
                        });
                    }
                });

            }.bind(this));
        },

        /**
         * Close the popup and fire the cancel event
         *
         * @method qui/controls/windows/Popup#cancel
         */
        cancel: function() {
            this.fireEvent('cancel', [this]);
            this.close();
        },

        /**
         * Is th window opened?
         * @returns {boolean}
         */
        isOpened: function() {
            return this.$opened;
        },

        /**
         * Return the content DOMNode
         *
         * @method qui/controls/windows/Popup#getContent
         * @return {HTMLElement} DIV
         */
        getContent: function() {
            return this.$Content;
        },

        /**
         * set the content of the popup
         *
         * @method qui/controls/windows/Popup#setContent
         * @return {String} html
         */
        setContent: function(html) {
            this.getContent().set('html', html);
            this.$queueAutoResize();
        },

        /**
         * Return the title DOMNode
         *
         * @method qui/controls/windows/Popup#getContent
         * @return {HTMLElement} DIV
         */
        getTitle: function() {
            return this.$Title;
        },

        /**
         * set the title of the popup
         *
         * @method qui/controls/windows/Popup#setContent
         * @return {String} html
         */
        setTitle: function(html) {
            this.getTitle().set('html', html);
        },

        /**
         * Return the title text DOMNode
         *
         * @method qui/controls/windows/Popup#getContent
         * @return {HTMLElement} DIV
         */
        getTitleText: function() {
            return this.$TitleText;
        },

        /**
         * set the title text of the popup
         *
         * @method qui/controls/windows/Popup#setContent
         * @return {String} html
         */
        setTitleText: function(html) {
            this.getTitleText().set('html', html);
        },

        /**
         * Add a Element to the button bar
         *
         * @method qui/controls/windows/Popup#addButton
         * @param {Object} Elm - {} or qui/controls/buttons/Button
         * @return {Object} qui/controls/windows/Popup
         */
        addButton: function(Elm) {
            if (!this.$Buttons) {
                return this;
            }

            var Node = Elm;

            Elm.inject(this.$Buttons, 'top');

            if (typeOf(Elm) !== 'element') {
                Node = Elm.getElm();
            }

            Node.setStyles({
                display: 'inline',
                'float': 'none'
            });

            this.$Buttons.setStyles({
                height: 50
            });

            return this;
        },

        /**
         * hide the button line
         *
         * @method qui/controls/windows/Popup#hideButtons
         * @return {Promise}
         */
        hideButtons: function() {
            var self = this;

            return new Promise(function(resolve) {
                var buttonHeight = self.$Buttons.getSize().y;

                self.$Buttons.setStyle('bottom', 0);
                self.$Buttons.setStyle('position', 'absolute');

                // var containerHeight = self.$Title.getSize().y;

                // self.$Content.setStyle(
                //     'height',
                //     'calc(100% - ' + containerHeight + 'px)'
                // );

                moofx(self.$Buttons).animate({
                    bottom: buttonHeight * -1
                }, {
                    duration: 200,
                    callback: function() {
                        self.$Buttons.setStyle('display', 'none');
                        resolve();
                    }
                });
            });
        },

        /**
         * show the button line
         *
         * @method qui/controls/windows/Popup#showButtons
         * @return {Promise}
         */
        showButtons: function() {
            var self = this;

            return new Promise(function(resolve) {
                self.$Buttons.setStyle('display', null);
                self.$Buttons.setStyle('display', null);
                resolve();
                // var containerHeight = self.$Buttons.getSize().y + self.$Title.getSize().y;
                //
                // moofx(self.$Content).animate({
                //     height: 'calc(100% - ' + containerHeight + 'px)'
                // }, {
                //     duration: 200,
                //     callback: function () {
                //         self.$Buttons.setStyle('position', 'absolute');
                //
                //         moofx(self.$Buttons).animate({
                //             bottom: 0
                //         }, {
                //             callback: function () {
                //                 resolve();
                //             }
                //         });
                //     }
                // });
            });
        },

        /**
         * Return the wanted button
         *
         * @param {String} name - name of the button
         * @returns {Boolean|Object} - qui/controls/buttons/Button
         */
        getButton: function(name) {
            var list = this.$Buttons.getElements('[data-quiid]');

            for (var i = 0, len = list.length; i < len; i++) {
                Control = QUI.Controls.getById(list[i].get('data-quiid'));

                if (Control && Control.getAttribute('name') === name) {
                    return Control;
                }
            }

            return false;
        },

        /**
         * Return the opening width
         *
         * @returns {number}
         */
        getOpeningWidth: function() {
            var width = QUI.getWindowSize().x;

            if (width > this.getAttribute('maxWidth')) {
                width = this.getAttribute('maxWidth');
            }

            return width;
        },

        /**
         * Return the opening height
         *
         * @returns {number}
         */
        getOpeningHeight: function() {
            var height = QUI.getWindowSize().y;

            if (this.getAttribute('autoresize') && this.$Content && this.$Elm) {
                if (SystemUtils.iOSversion()) {
                    height = Math.min(height, QUI.getBodySize().y);
                }

                const styles = window.getComputedStyle(this.$Elm);
                const frameHeight = ['borderTopWidth', 'borderBottomWidth', 'paddingTop', 'paddingBottom']
                    .reduce((sum, property) => sum + (parseFloat(styles[property]) || 0), 0);
                const contentHeight = this.$Content.getBoundingClientRect().height +
                    this.$Title.getBoundingClientRect().height + this.$Buttons.getBoundingClientRect().height;

                let targetHeight = Math.ceil(contentHeight + frameHeight);
                const tolerance = this.getAttribute('autoResizeShrinkTolerance');
                if (tolerance > 0) {
                    const currentHeight = this.$Elm.getBoundingClientRect().height;
                    const spareHeight = currentHeight - targetHeight;
                    if (spareHeight > 0 && spareHeight <= tolerance) {
                        targetHeight = currentHeight;
                    }
                }
                height = Math.min(height, targetHeight);

                if (this.getAttribute('maxHeight') === false) {
                    return height;
                }
            }

            if (height > this.getAttribute('maxHeight')) {
                height = this.getAttribute('maxHeight');
            }

            return height;
        },

        /**
         * Observe intrinsic content sizes, including asynchronously inserted controls and images.
         */
        $startAutoResize: function() {
            this.$stopAutoResize();

            if (!this.getAttribute('autoresize')) {
                return;
            }

            this.$autoResizeActive = true;

            if (typeof window.ResizeObserver === 'function') {
                this.$autoResizeObserver = new window.ResizeObserver(() => this.$queueAutoResize());
                [this.$Content, this.$Title, this.$Buttons].forEach(Element => {
                    this.$autoResizeObserver.observe(Element);
                });
            }
        },

        /**
         * Coalesce content changes and wait for an ongoing window animation to finish.
         */
        $queueAutoResize: function() {
            if (!this.$autoResizeActive || this.$autoResizeAnimating || this.$autoResizeFrame !== null) {
                return;
            }

            const scroll = this.$Content.parentElement;
            if (this.getAttribute('autoresize') && !this.$scroll && !this.$resizing
                && Math.abs(this.$Elm.getBoundingClientRect().height - this.getOpeningHeight()) >= 1) {
                // Hide the transient bar before paint, preserving the observed width until the next frame.
                if (scroll.offsetWidth > scroll.clientWidth) {
                    scroll.style.setProperty('--_qui-popup-sizing-width', scroll.clientWidth + 'px');
                }
                this.$Elm.classList.add('qui-window-popup--sizing');
            }

            this.$autoResizeFrame = window.requestAnimationFrame(() => {
                this.$autoResizeFrame = null;

                if (!this.$autoResizeActive || !this.$opened || !this.$Elm || this.$autoResizeAnimating) {
                    return;
                }

                scroll.style.removeProperty('--_qui-popup-sizing-width');
                if (!this.getAttribute('autoresize') || this.$resizing || this.$scroll) {
                    this.$Elm.classList.remove('qui-window-popup--sizing');
                    return;
                }

                const height = this.getOpeningHeight();

                if (Math.abs(this.$Elm.getBoundingClientRect().height - height) >= 1) {
                    this.resize();
                } else {
                    this.$Elm.classList.remove('qui-window-popup--sizing');
                }
            });
        },

        /**
         * Release observers and pending work before closing or destroying the window.
         */
        $stopAutoResize: function() {
            this.$autoResizeActive = false;
            this.$autoResizeSequence++;
            this.$autoResizeAnimating = false;
            this.$Elm?.classList.remove('qui-window-popup--sizing');
            this.$Content?.parentElement?.style.removeProperty('--_qui-popup-sizing-width');

            if (this.$autoResizeObserver) {
                this.$autoResizeObserver.disconnect();
                this.$autoResizeObserver = null;
            }

            if (this.$autoResizeFrame !== null) {
                window.cancelAnimationFrame(this.$autoResizeFrame);
                this.$autoResizeFrame = null;
            }
        },

        /**
         * create and open a new sheet
         *
         * @method qui/controls/windows/Popup#openSheet
         * @param {Function} onfinish - callback function
         */
        openSheet: function(onfinish) {
            var Sheet = new Element('div', {
                'class': 'qui-window-popup-sheet box',
                html: '<div class="qui-window-popup-sheet-content box"></div>' +
                    '<div class="qui-window-popup-sheet-buttons box">' +
                    '<div class="back button btn-white">' +
                    '<span>' +
                    Locale.get(
                        'qui/controls/windows/Popup',
                        'btn.back'
                    ) +
                    '</span>' +
                    '</div>' +
                    '</div>',
                styles: {
                    left: '-110%'
                }
            }).inject(this.$Elm);

            Sheet.getElement('.back').addEvent(
                'click',
                function() {
                    Sheet.fireEvent('close');
                }
            );

            Sheet.addEvent('close', function() {
                moofx(Sheet).animate({
                    left: '-100%'
                }, {
                    callback: function() {
                        Sheet.destroy();
                    }
                });
            });

            // heights
            var Content = Sheet.getElement('.qui-window-popup-sheet-content');

            Content.setStyles({
                height: Sheet.getSize().y - 80
            });


            // effect
            moofx(Sheet).animate({
                left: 0
            }, {
                callback: function() {
                    onfinish(Content, Sheet);
                }
            });
        },

        //region drag drop

        /**
         * event: mouse down - if window has draggable true
         * @param e
         */
        $dragMouseDown: function(e) {
            e.stop();

            var elmPos = this.$Elm.getPosition();
            var elmSize = this.$Elm.getSize();
            var winSize = QUI.getWindowSize();

            this.$draging = true;
            this.$dragStartMousePosX = e.client.x;
            this.$dragStartMousePosY = e.client.y;

            this.$dragStartElmPosX = elmPos.x;
            this.$dragStartElmPosY = elmPos.y;

            // detect max movement
            this.$dragMaxX = winSize.x - elmSize.x;
            this.$dragMaxY = winSize.y - this.$Title.getSize().y;

            document.addEvent('mousemove', this.$dragMouseMove);
            document.addEvent('mouseup', this.$dragMouseUp);
        },

        /**
         * event: mouse move - if window has draggable true
         * @param e
         */
        $dragMouseMove: function(e) {
            if (this.$draging === false) {
                return;
            }

            e.stop();
            var mouseX = this.$dragStartMousePosX - e.client.x;
            var mouseY = this.$dragStartMousePosY - e.client.y;

            var diffX = this.$dragStartElmPosX - mouseX;
            var diffY = this.$dragStartElmPosY - mouseY;

            if (diffX < 0) {
                diffX = 0;
            } else {
                if (diffX > this.$dragMaxX) {
                    diffX = this.$dragMaxX;
                }
            }

            if (diffY < 0) {
                diffY = 0;
            } else {
                if (diffY > this.$dragMaxY) {
                    diffY = this.$dragMaxY;
                }
            }

            this.$Elm.setStyles({
                left: diffX,
                top: diffY
            });
        },

        /**
         * event: mouse move - if window has draggable true
         */
        $dragMouseUp: function() {
            this.$draging = false;

            document.removeEvent('mousemove', this.$dragMouseMove);
            document.removeEvent('mouseup', this.$dragMouseUp);
        },

        //endregion

        //region resize

        /**
         * event: mose down -> if window is resizable
         * @param e
         */
        $resizeMouseDown: function(e) {
            e.stop();

            var elmSize = this.$Elm.getSize();

            this.$resizing = true;
            this.$dragStartMousePosX = e.client.x;
            this.$dragStartMousePosY = e.client.y;

            this.$resizeElmSizeX = elmSize.x;
            this.$resizeElmSizeY = elmSize.y;
            this.$resizeOpeneningX = this.getOpeningWidth();
            this.$resizeOpeneningY = this.getOpeningHeight();

            document.addEvent('mousemove', this.$resizeMouseMove);
            document.addEvent('mouseup', this.$resizeMouseUp);

            this.fireEvent('resizeBegin', [this]);
        },

        /**
         * event: mose move -> if window is resizable
         * @param e
         */
        $resizeMouseMove: function(e) {
            if (this.$resizing === false) {
                return;
            }

            e.stop();

            var width, height, x, y;

            x = e.client.x;
            y = e.client.y;

            var diffX = x - this.$dragStartMousePosX;
            var diffY = y - this.$dragStartMousePosY;

            width = parseInt(this.$resizeElmSizeX + diffX);
            height = parseInt(this.$resizeElmSizeY + diffY);

            if (width < this.$resizeOpeneningX) {
                width = this.$resizeOpeneningX;
            }

            if (height < this.$resizeOpeneningY) {
                height = this.$resizeOpeneningY;
            }

            this.$Elm.setStyles({
                width: width,
                height: height
            });
        },

        /**
         * event: mose move -> if window is resizable
         * @param e
         */
        $resizeMouseUp: function(e) {
            this.$resizing = false;

            document.removeEvent('mousemove', this.$dragMouseMove);
            document.removeEvent('mouseup', this.$dragMouseUp);

            this.fireEvent('resize', [this]);
        }
    });
});
