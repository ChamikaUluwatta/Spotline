/**
 * Player D-Bus connection and monitoring module.
 * @module player
 */

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { MPRIS, DBUS } from './constants.js';
import { isSupportedPlayer } from './utils.js';

/**
 * Creates a D-Bus proxy for communicating with a media player.
 * @param {string} busName - The D-Bus bus name of the player
 * @param {string} path - The object path
 * @param {string} iface - The interface name
 * @returns {Gio.DBusProxy} The D-Bus proxy
 */
function createPlayerProxy(busName, path, iface) {
    return Gio.DBusProxy.new_for_bus_sync(
        Gio.BusType.SESSION,
        Gio.DBusProxyFlags.NONE,
        null,
        busName,
        path,
        iface,
        null
    );
}

/**
 * Lists all available D-Bus names on the session bus.
 * @param {Function} callback - Callback receiving array of names
 */
function listDBusNames(callback) {
    try {
        const dbusProxy = createPlayerProxy(
            DBUS.DBUS_INTERFACE,
            DBUS.DBUS_PATH,
            DBUS.DBUS_INTERFACE
        );

        dbusProxy.call(
            'ListNames',
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (proxy, result) => {
                try {
                    const reply = proxy.call_finish(result);
                    const names = reply.get_child_value(0).deep_unpack();
                    callback(names);
                } catch (e) {
                    logError(e, 'Failed to list DBus names');
                    callback([]);
                }
            }
        );
    } catch (e) {
        logError(e, 'Failed to query DBus');
        callback([]);
    }
}

/**
 * Checks if a player is currently playing.
 * @param {string} busName - The D-Bus bus name of the player
 * @returns {boolean} True if the player is in Playing state
 */
function isPlayerPlaying(busName) {
    try {
        const playerProxy = createPlayerProxy(
            busName,
            MPRIS.PLAYER_PATH,
            MPRIS.PLAYER_INTERFACE
        );

        const playbackStatus = playerProxy.get_cached_property('PlaybackStatus');
        if (playbackStatus) {
            const status = playbackStatus.unpack();
            return status === 'Playing';
        }
    } catch (e) {
        // Ignore errors, player might not be available
    }
    return false;
}

/**
 * Finds the active player to connect to.
 * Prioritizes playing players, falls back to any supported player.
 * @param {Function} callback - Callback receiving bus name or null
 */
function findActivePlayer(callback) {
    listDBusNames((names) => {
        let foundPlayer = null;

        // First try to find a playing supported player
        for (const name of names) {
            if (isSupportedPlayer(name)) {
                if (isPlayerPlaying(name)) {
                    foundPlayer = name;
                    break;
                }
            }
        }

        // If no playing player, connect to any supported player
        if (!foundPlayer) {
            for (const name of names) {
                if (isSupportedPlayer(name)) {
                    foundPlayer = name;
                    break;
                }
            }
        }

        callback(foundPlayer);
    });
}

/**
 * Retrieves track metadata from the player.
 * @param {Gio.DBusProxy} playerProxy - The player proxy
 * @returns {Object|null} Track metadata object or null
 */
function getTrackMetadata(playerProxy) {
    try {
        const metadata = playerProxy.get_cached_property('Metadata');
        if (!metadata) {
            return null;
        }

        const metadataDict = metadata.deep_unpack();
        const title = metadataDict['xesam:title']?.unpack() || null;
        const artist = metadataDict['xesam:artist']?.deep_unpack()[0] || null;
        const album = metadataDict['xesam:album']?.unpack() || null;

        if (!title && !artist) {
            return null;
        }

        return {
            title: title || 'Unknown Track',
            artist: artist || 'Unknown Artist',
            album: album || 'Unknown Album'
        };
    } catch (e) {
        logError(e, 'Failed to get track metadata');
        return null;
    }
}

/**
 * Gets the current playback position in milliseconds.
 * @param {Gio.DBusProxy} propertiesProxy - The properties proxy
 * @param {Function} callback - Callback receiving position in ms
 */
function getPlaybackPosition(propertiesProxy, callback) {
    try {
        propertiesProxy.call(
            'Get',
            new GLib.Variant('(ss)', [MPRIS.PLAYER_INTERFACE, 'Position']),
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (proxy, result) => {
                try {
                    const reply = proxy.call_finish(result);
                    const positionUs = reply.get_child_value(0).get_variant().get_int64();
                    const positionMs = positionUs / 1000;
                    callback(positionMs);
                } catch (e) {
                    logError(e, 'Failed to get playback position');
                    callback(0);
                }
            }
        );
    } catch (e) {
        logError(e, 'Failed to get playback position');
        callback(0);
    }
}

/**
 * Controls player playback (play/pause/next/previous).
 * @param {Gio.DBusProxy} playerProxy - The player proxy
 * @param {string} action - The action to perform (PlayPause, Next, Previous)
 */
function controlPlayback(playerProxy, action) {
    if (!playerProxy) {
        return;
    }

    try {
        playerProxy.call(
            action,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            null
        );
    } catch (e) {
        logError(e, `Failed to ${action}`);
    }
}

/**
 * Gets the current playback status.
 * @param {Gio.DBusProxy} playerProxy - The player proxy
 * @returns {string} The playback status (Playing, Paused, Stopped)
 */
function getPlaybackStatus(playerProxy) {
    try {
        const playbackStatus = playerProxy.get_cached_property('PlaybackStatus');
        if (playbackStatus) {
            return playbackStatus.unpack();
        }
    } catch (e) {
        logError(e, 'Failed to get playback status');
    }
    return 'Stopped';
}

export {
    createPlayerProxy,
    listDBusNames,
    isPlayerPlaying,
    findActivePlayer,
    getTrackMetadata,
    getPlaybackPosition,
    controlPlayback,
    getPlaybackStatus
};
