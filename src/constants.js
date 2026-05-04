/**
 * MPRIS constants for media player D-Bus communication.
 * @readonly
 * @enum {string}
 */
const MPRIS = {
    PLAYER_PATH: '/org/mpris/MediaPlayer2',
    PLAYER_INTERFACE: 'org.mpris.MediaPlayer2.Player',
    PROPERTIES_INTERFACE: 'org.freedesktop.DBus.Properties'
};

/**
 * External API endpoints.
 * @readonly
 * @enum {string}
 */
const API = {
    LYRICS_URL: 'https://lrclib.net/api/get'
};

/**
 * Default settings for the extension.
 * @readonly
 * @enum {*}
 */
const DEFAULT_SETTINGS = {
    SHOW_LYRICS: true,
    MAX_TEXT_LENGTH: 80,
    UPDATE_INTERVAL: 500
};

/**
 * D-Bus monitoring configuration.
 * @readonly
 * @enum {*}
 */
const DBUS = {
    BUS_NAME: 'org.mpris.MediaPlayer2.*',
    DBUS_INTERFACE: 'org.freedesktop.DBus',
    DBUS_PATH: '/org/freedesktop/DBus'
};

export { MPRIS, API, DEFAULT_SETTINGS, DBUS };
