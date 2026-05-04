/**
 * Utility functions for the Music Lyrics extension.
 * @module utils
 */

/**
 * Checks if a D-Bus bus name is a supported music player.
 * Supports Spotify, YouTube Music, and browser-based players.
 * @param {string} busName - The D-Bus bus name to check
 * @returns {boolean} True if the player is supported
 */
function isSupportedPlayer(busName) {
    if (busName === 'org.mpris.MediaPlayer2.spotify' ||
        busName === 'org.mpris.MediaPlayer2.youtube-music') {
        return true;
    }

    const browserPatterns = [
        /^org\.mpris\.MediaPlayer2\.chromium\.instance\d+$/,
        /^org\.mpris\.MediaPlayer2\.chrome\.instance\d+$/,
        /^org\.mpris\.MediaPlayer2\.firefox\.instance\d+$/,
        /^org\.mpris\.MediaPlayer2\.brave\.instance\d+$/,
        /^org\.mpris\.MediaPlayer2\.edge\.instance\d+$/
    ];

    return browserPatterns.some(pattern => pattern.test(busName));
}

/**
 * Truncates text to a maximum length with ellipsis.
 * @param {string} text - The text to truncate
 * @param {number} maxLength - Maximum length before truncation
 * @returns {string} The truncated text
 */
function truncateText(text, maxLength) {
    if (text.length <= maxLength) {
        return text;
    }
    return text.substring(0, maxLength - 3) + '...';
}

/**
 * Extracts player name and icon from D-Bus bus name.
 * @param {string} busName - The D-Bus bus name
 * @returns {Object} Object containing playerName and playerIcon
 */
function getPlayerInfo(busName) {
    let playerName = 'Unknown Player';
    let playerIcon = '♪';

    if (busName.includes('spotify')) {
        playerName = 'Spotify';
        playerIcon = '🎵';
    } else if (busName.includes('youtube-music')) {
        playerName = 'YouTube Music';
        playerIcon = '🎵';
    } else if (busName.includes('chromium')) {
        playerName = 'Chromium';
        playerIcon = '🌐';
    } else if (busName.includes('chrome')) {
        playerName = 'Chrome';
        playerIcon = '🌐';
    } else if (busName.includes('firefox')) {
        playerName = 'Firefox';
        playerIcon = '🌐';
    } else if (busName.includes('brave')) {
        playerName = 'Brave';
        playerIcon = '🌐';
    } else if (busName.includes('edge')) {
        playerName = 'Edge';
        playerIcon = '🌐';
    }

    return { playerName, playerIcon };
}

export { isSupportedPlayer, truncateText, getPlayerInfo };
