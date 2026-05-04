/**
 * Main indicator class for the Music Lyrics extension.
 * @module indicator
 */

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { DEFAULT_SETTINGS } from './constants.js';
import { truncateText, getPlayerInfo } from './utils.js';
import { fetchLyrics, getCurrentLyricLine } from './lyrics.js';
import { createPlayerProxy, findActivePlayer, getTrackMetadata, getPlaybackPosition, controlPlayback, getPlaybackStatus } from './player.js';
import { buildMenu, updatePlayerInfo, updateTrackInfo, updatePlayPauseButton } from './menu.js';

const MPRIS = {
    PLAYER_PATH: '/org/mpris/MediaPlayer2',
    PLAYER_INTERFACE: 'org.mpris.MediaPlayer2.Player'
};

/**
 * MusicLyricsIndicator - Main panel button indicator class.
 * Displays current track/lyrics in the top bar with popup controls.
 * @extends PanelMenu.Button
 */
const MusicLyricsIndicator = GObject.registerClass(
class MusicLyricsIndicator extends PanelMenu.Button {
    /**
     * Initializes the indicator.
     * @override
     */
    _init() {
        super._init(0.5, 'Music Lyrics Indicator');

        this._label = null;
        this._infoIcon = null;
        this._playPauseButton = null;
        this._menuBuilder = null;
        this._menuItems = null;
        this._controlsBox = null;

        this._currentTrack = null;
        this._currentLyrics = null;
        this._currentLine = '';

        this._proxy = null;
        this._playerProxy = null;
        this._propertiesChangedId = null;
        this._lyricsTimeoutId = null;

        this._currentBusName = null;
        this._busWatchId = null;

        this._settings = { ...DEFAULT_SETTINGS };

        this._initUI();
        this._buildMenu();
        this._setupDBusMonitoring();
    }

    /**
     * Initializes the UI components (label and info icon).
     * @private
     */
    _initUI() {
        const box = new St.BoxLayout({
            style_class: 'panel-status-menu-box'
        });

        this._label = new St.Label({
            text: 'No music playing',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'spotify-lyrics-label'
        });
        this._label.clutter_text.ellipsize = 3;

        this._infoIcon = new St.Icon({
            icon_name: 'dialog-information-symbolic',
            style_class: 'system-status-icon',
            icon_size: 16,
            y_align: Clutter.ActorAlign.CENTER,
            opacity: 0,
            reactive: true
        });

        box.add_child(this._label);
        box.add_child(this._infoIcon);
        this.add_child(box);

        this.connect('enter-event', () => {
            this._infoIcon.ease({
                opacity: 255,
                duration: 200,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD
            });
        });

        this.connect('leave-event', () => {
            this._infoIcon.ease({
                opacity: 0,
                duration: 200,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD
            });
        });
    }

    /**
     * Builds the popup menu with all controls.
     * @private
     */
    _buildMenu() {
        const menuBuilder = buildMenu(
            {
                onControlPlayback: (action) => controlPlayback(this._playerProxy, action),
                onLyricsToggle: (state) => this._onLyricsToggle(state),
                onRefresh: () => this._findActivePlayer()
            },
            this._settings.showLyrics
        );

        this._menuItems = menuBuilder.menuItems;
        this._controlsBox = menuBuilder.controlsBox;
        menuBuilder.addToMenu(this.menu);

        // Store reference to play/pause button
        const controlsBox = menuBuilder.controlsBox;
        if (controlsBox && controlsBox.get_children) {
            const children = controlsBox.get_children();
            if (children.length > 1) {
                this._playPauseButton = children[1];
            }
        }
    }

    /**
     * Handles lyrics toggle switch.
     * @private
     * @param {boolean} state - Whether lyrics are enabled
     */
    _onLyricsToggle(state) {
        this._settings.showLyrics = state;
        if (!state) {
            if (this._lyricsTimeoutId) {
                GLib.source_remove(this._lyricsTimeoutId);
                this._lyricsTimeoutId = null;
            }
            this._updateTrackInfo();
        } else {
            this._updateTrackInfo();
        }
    }

    /**
     * Sets up D-Bus monitoring for media players.
     * @private
     */
    _setupDBusMonitoring() {
        this._busWatchId = Gio.bus_watch_name(
            Gio.BusType.SESSION,
            'org.mpris.MediaPlayer2.*',
            Gio.BusNameWatcherFlags.NONE,
            () => this._findActivePlayer(),
            () => this._findActivePlayer()
        );

        this._findActivePlayer();
    }

    /**
     * Finds and connects to an active media player.
     * @private
     */
    _findActivePlayer() {
        findActivePlayer((busName) => {
            if (busName) {
                this._connectToPlayer(busName);
            } else {
                this._label.set_text('No music playing');
            }
        });
    }

    /**
     * Connects to a media player via D-Bus.
     * @private
     * @param {string} busName - The D-Bus bus name
     * @returns {boolean} True if connection successful
     */
    _connectToPlayer(busName) {
        try {
            const proxy = createPlayerProxy(
                busName,
                MPRIS.PLAYER_PATH,
                'org.freedesktop.DBus.Properties'
            );

            const playerProxy = createPlayerProxy(
                busName,
                MPRIS.PLAYER_PATH,
                MPRIS.PLAYER_INTERFACE
            );

            if (this._propertiesChangedId && this._playerProxy) {
                this._playerProxy.disconnect(this._propertiesChangedId);
            }

            this._proxy = proxy;
            this._playerProxy = playerProxy;
            this._currentBusName = busName;

            this._propertiesChangedId = this._playerProxy.connect(
                'g-properties-changed',
                this._onPropertiesChanged.bind(this)
            );

            this._updatePlayerInfo();
            this._updateTrackInfo();
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Handles property changes from the player.
     * @private
     */
    _onPropertiesChanged() {
        this._updateTrackInfo();
        this._updatePlayPauseButton();
    }

    /**
     * Updates the player info display in the menu.
     * @private
     */
    _updatePlayerInfo() {
        if (!this._currentBusName) {
            if (this._menuItems && this._menuItems.playerInfo) {
                this._menuItems.playerInfo.label.text = 'No player connected';
            }
            return;
        }

        const { playerName, playerIcon } = getPlayerInfo(this._currentBusName);

        if (this._menuItems && this._menuItems.playerInfo) {
            this._menuItems.playerInfo.label.text = `${playerIcon} Playing from ${playerName}`;
        }
    }

    /**
     * Updates the track info display and fetches lyrics.
     * @private
     */
    _updateTrackInfo() {
        if (!this._playerProxy) {
            return;
        }

        const track = getTrackMetadata(this._playerProxy);

        if (!track) {
            this._label.set_text('♪');
            if (this._menuItems && this._menuItems.trackInfo) {
                this._menuItems.trackInfo.label.text = 'Unknown track';
            }
            return;
        }

        this._currentTrack = track;

        if (this._menuItems && this._menuItems.trackInfo) {
            this._menuItems.trackInfo.label.text = `${track.artist} - ${track.title}`;
        }

        if (this._settings.showLyrics) {
            this._fetchLyrics(track.title, track.artist);
        } else {
            this._label.set_text(truncateText(`${track.artist} - ${track.title}`, this._settings.maxTextLength));
        }
    }

    /**
     * Fetches lyrics for the current track.
     * @private
     * @param {string} title - Track title
     * @param {string} artist - Artist name
     */
    _fetchLyrics(title, artist) {
        if (this._lyricsTimeoutId) {
            GLib.source_remove(this._lyricsTimeoutId);
            this._lyricsTimeoutId = null;
        }

        fetchLyrics(title, artist, (lyricsData, fallbackText) => {
            if (lyricsData && lyricsData.type === 'synced') {
                this._currentLyrics = lyricsData.lyrics;
                this._startLyricsDisplay();
            } else if (lyricsData && lyricsData.type === 'plain') {
                this._label.set_text(truncateText(lyricsData.text || fallbackText, 80));
            } else {
                this._label.set_text(truncateText(fallbackText, 80));
            }
        });
    }

    /**
     * Starts the lyrics display loop.
     * @private
     */
    _startLyricsDisplay() {
        if (!this._currentLyrics || this._currentLyrics.length === 0) {
            return;
        }

        this._updateCurrentLyricLine();

        this._lyricsTimeoutId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            this._settings.updateInterval,
            () => {
                this._updateCurrentLyricLine();
                return GLib.SOURCE_CONTINUE;
            }
        );
    }

    /**
     * Updates the current lyric line based on playback position.
     * @private
     */
    _updateCurrentLyricLine() {
        if (!this._proxy || !this._currentLyrics || this._currentLyrics.length === 0) {
            return;
        }

        getPlaybackPosition(this._proxy, (positionMs) => {
            const currentLine = getCurrentLyricLine(this._currentLyrics, positionMs);

            if (currentLine !== this._currentLine) {
                this._currentLine = currentLine;
                this._label.set_text(truncateText(currentLine, 80));
                log(`[Spotify Lyrics] Updated to: ${currentLine} (position: ${positionMs}ms)`);
            }
        });
    }

    /**
     * Updates the play/pause button icon.
     * @private
     */
    _updatePlayPauseButton() {
        if (!this._playerProxy || !this._playPauseButton) {
            return;
        }

        try {
            const status = getPlaybackStatus(this._playerProxy);
            updatePlayPauseButton(this._playPauseButton, status);
        } catch (e) {
            logError(e, 'Failed to update play/pause button');
        }
    }

    /**
     * Cleans up resources on destroy.
     * @override
     */
    destroy() {
        if (this._lyricsTimeoutId) {
            GLib.source_remove(this._lyricsTimeoutId);
            this._lyricsTimeoutId = null;
        }

        if (this._propertiesChangedId && this._playerProxy) {
            this._playerProxy.disconnect(this._propertiesChangedId);
            this._propertiesChangedId = null;
        }

        if (this._busWatchId) {
            Gio.bus_unwatch_name(this._busWatchId);
            this._busWatchId = null;
        }

        this._proxy = null;
        this._playerProxy = null;
        super.destroy();
    }
});

export { MusicLyricsIndicator };
