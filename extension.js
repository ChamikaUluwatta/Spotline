/**
 * Music Lyrics Extension - GNOME Shell Extension
 * Displays synchronized lyrics for currently playing music in the top bar.
 * @module extension
 * @license MIT
 */

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { MusicLyricsIndicator } from './src/indicator.js';

/**
 * Main extension class for enabling/disabling the extension.
 */
class MusicLyricsExtension {
    /** @type {MusicLyricsIndicator|null} */
    _indicator = null;

    /**
     * Enables the extension by creating and adding the indicator to the panel.
     */
    enable() {
        this._indicator = new MusicLyricsIndicator();
        Main.panel.addToStatusArea('music-lyrics-indicator', this._indicator);
    }

    /**
     * Disables the extension by destroying the indicator.
     */
    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}

export default MusicLyricsExtension;
