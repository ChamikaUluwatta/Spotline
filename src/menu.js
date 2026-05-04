/**
 * Popup menu construction module.
 * @module menu
 */

import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/**
 * Creates the popup menu structure.
 * @param {Object} callbacks - Object containing callback functions
 * @param {Function} callbacks.onControlPlayback - Called with action string
 * @param {Function} callbacks.onLyricsToggle - Called with boolean state
 * @param {Function} callbacks.onRefresh - Called when refresh is clicked
 * @param {boolean} initialLyricsState - Initial lyrics toggle state
 * @returns {Object} Object containing menu items for updating
 */
function buildMenu(callbacks, initialLyricsState = true) {
    const menuItems = {};

    // Player info section
    menuItems.playerInfo = new PopupMenu.PopupMenuItem('No player connected', {
        reactive: false
    });
    menuItems.playerInfo.label.style = 'font-size: 0.85em; color: #888;';

    // Track info section
    menuItems.trackInfo = new PopupMenu.PopupMenuItem('No track playing', {
        reactive: false
    });

    // Playback controls
    const controlsBox = new St.BoxLayout({
        style_class: 'popup-menu-item',
        x_expand: true,
        x_align: Clutter.ActorAlign.CENTER,
        style: 'spacing: 12px;'
    });

    const prevButton = createControlButton('media-skip-backward-symbolic', () => {
        callbacks.onControlPlayback('Previous');
    });

    const playPauseButton = createControlButton('media-playback-start-symbolic', () => {
        callbacks.onControlPlayback('PlayPause');
    });

    const nextButton = createControlButton('media-skip-forward-symbolic', () => {
        callbacks.onControlPlayback('Next');
    });

    controlsBox.add_child(prevButton);
    controlsBox.add_child(playPauseButton);
    controlsBox.add_child(nextButton);

    const controlsItem = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        can_focus: false
    });
    controlsItem.add_child(controlsBox);

    // Lyrics toggle
    menuItems.lyricsToggle = new PopupMenu.PopupSwitchMenuItem(
        'Show Lyrics',
        initialLyricsState
    );
    menuItems.lyricsToggle.connect('toggled', (item) => {
        callbacks.onLyricsToggle(item.state);
    });

    // Refresh button
    menuItems.refreshItem = new PopupMenu.PopupMenuItem('Refresh Player');
    menuItems.refreshItem.connect('activate', () => {
        callbacks.onRefresh();
    });

    // Info submenu
    menuItems.infoSubmenu = new PopupMenu.PopupSubMenuMenuItem('About');

    const githubItem = new PopupMenu.PopupMenuItem('View on GitHub');
    githubItem.connect('activate', () => {
        Gio.AppInfo.launch_default_for_uri(
            'https://github.com/d3osaju/Spotline',
            null
        );
    });

    const creditsItem = new PopupMenu.PopupMenuItem('Created by deosaju', {
        reactive: false
    });
    creditsItem.label.style = 'font-size: 0.9em; color: #888;';

    // Return menu builder function
    return {
        addToMenu: (menu) => {
            menu.addMenuItem(menuItems.playerInfo);
            menu.addMenuItem(menuItems.trackInfo);
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            menu.addMenuItem(controlsItem);
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            menu.addMenuItem(menuItems.lyricsToggle);
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            menu.addMenuItem(menuItems.refreshItem);
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            menuItems.infoSubmenu.menu.addMenuItem(githubItem);
            menuItems.infoSubmenu.menu.addMenuItem(creditsItem);
            menu.addMenuItem(menuItems.infoSubmenu);
        },
        menuItems,
        controlsBox
    };
}

/**
 * Creates a control button for the playback controls.
 * @param {string} iconName - The icon name
 * @param {Function} onClick - Click handler
 * @returns {St.Button} The created button
 */
function createControlButton(iconName, onClick) {
    const button = new St.Button({
        style_class: 'button',
        child: new St.Icon({
            icon_name: iconName,
            icon_size: 20
        })
    });
    button.connect('clicked', onClick);
    return button;
}

/**
 * Updates the player info display in the menu.
 * @param {Object} menuItems - The menu items object
 * @param {string} playerName - The player name
 * @param {string} playerIcon - The player icon emoji
 */
function updatePlayerInfo(menuItems, playerName, playerIcon) {
    if (menuItems.playerInfo) {
        menuItems.playerInfo.label.text = `${playerIcon} Playing from ${playerName}`;
    }
}

/**
 * Updates the track info display in the menu.
 * @param {Object} menuItems - The menu items object
 * @param {string} trackInfo - The track info text
 */
function updateTrackInfo(menuItems, trackInfo) {
    if (menuItems.trackInfo) {
        menuItems.trackInfo.label.text = trackInfo;
    }
}

/**
 * Updates the play/pause button icon based on playback status.
 * @param {St.Button} button - The play/pause button
 * @param {string} status - The playback status (Playing, Paused, Stopped)
 */
function updatePlayPauseButton(button, status) {
    if (!button) {
        return;
    }

    const icon = status === 'Playing' ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
    button.child.icon_name = icon;
}

export { buildMenu, createControlButton, updatePlayerInfo, updateTrackInfo, updatePlayPauseButton };
