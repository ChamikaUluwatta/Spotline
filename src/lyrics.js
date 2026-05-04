/**
 * Lyrics fetching and parsing module.
 * @module lyrics
 */

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { API } from './constants.js';

/**
 * Fetches lyrics from LRCLIB API for a given track.
 * @param {string} title - The track title
 * @param {string} artist - The artist name
 * @param {Function} callback - Callback receiving lyrics data or null
 */
function fetchLyrics(title, artist, callback) {
    const url = `${API.LYRICS_URL}?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
    const file = Gio.File.new_for_uri(url);

    file.load_contents_async(null, (source, result) => {
        try {
            const [success, contents] = source.load_contents_finish(result);

            if (!success) {
                callback(null, `${artist} - ${title}`);
                return;
            }

            const decoder = new TextDecoder('utf-8');
            const response = decoder.decode(contents);
            const data = JSON.parse(response);

            if (data.syncedLyrics) {
                const parsedLyrics = parseLRC(data.syncedLyrics);
                callback({ type: 'synced', lyrics: parsedLyrics }, null);
            } else if (data.plainLyrics) {
                const firstLine = data.plainLyrics.split('\n')[0];
                callback({ type: 'plain', text: firstLine || `${artist} - ${title}` }, null);
            } else {
                callback(null, `${artist} - ${title}`);
            }
        } catch (e) {
            logError(e, 'Failed to fetch lyrics');
            callback(null, `${artist} - ${title}`);
        }
    });
}

/**
 * Parses LRC (Lyric) format into timestamped lines.
 * Format: [mm:ss.xx]lyrics
 * @param {string} lrcText - The LRC formatted text
 * @returns {Array<{time: number, text: string}>} Array of lyric lines with timestamps
 */
function parseLRC(lrcText) {
    const lines = [];
    const lrcLines = lrcText.split('\n');

    for (const line of lrcLines) {
        const match = line.match(/\[(\d+):(\d+)\.(\d+)\](.*)/);
        if (match) {
            const minutes = parseInt(match[1]);
            const seconds = parseInt(match[2]);
            const centiseconds = parseInt(match[3]);
            const text = match[4].trim();

            const timeMs = (minutes * 60 + seconds) * 1000 + centiseconds * 10;

            if (text) {
                lines.push({ time: timeMs, text: text });
            }
        }
    }

    return lines.sort((a, b) => a.time - b.time);
}

/**
 * Finds the current lyric line based on playback position.
 * @param {Array<{time: number, text: string}>} lyrics - Parsed lyrics array
 * @param {number} positionMs - Current playback position in milliseconds
 * @returns {string} The current lyric line text
 */
function getCurrentLyricLine(lyrics, positionMs) {
    if (!lyrics || lyrics.length === 0) {
        return '';
    }

    let currentLine = lyrics[0].text;

    for (let i = lyrics.length - 1; i >= 0; i--) {
        if (lyrics[i].time <= positionMs) {
            currentLine = lyrics[i].text;
            break;
        }
    }

    return currentLine;
}

export { fetchLyrics, parseLRC, getCurrentLyricLine };
