import * as MediaLibrary from 'expo-media-library';

const MAX_SQUARE_SIZE = 1080;
const ALBUM_NAME = 'ISquare';

// Cached album reference so we only call getAlbumAsync once per session
let albumCache = null;

/**
 * Returns the side length of the output square.
 * Uses the longer dimension of the source image, capped at MAX_SQUARE_SIZE.
 * @param {number} width  - source image width in pixels
 * @param {number} height - source image height in pixels
 * @returns {number}
 */
export function getSquareSize(width, height) {
  return Math.min(Math.max(width, height), MAX_SQUARE_SIZE);
}

/**
 * Requests gallery write permission if not already granted, then saves the
 * image at the given URI into the "ISquare" album in the device photo library.
 * Creates the album on first use.
 * @param {string} uri - local file:// URI of the square JPEG to save
 * @returns {Promise<boolean>} true on success
 */
export async function saveImageToGallery(uri) {
  const { status } = await MediaLibrary.requestPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Gallery permission denied');
  }

  // Create the asset in the default photo library first
  const asset = await MediaLibrary.createAssetAsync(uri);

  // Then place it in (or create) the ISquare album
  if (albumCache) {
    await MediaLibrary.addAssetsToAlbumAsync([asset], albumCache, false);
  } else {
    // Check if the album already exists from a previous app session
    const existing = await MediaLibrary.getAlbumAsync(ALBUM_NAME);
    if (existing) {
      albumCache = existing;
      await MediaLibrary.addAssetsToAlbumAsync([asset], albumCache, false);
    } else {
      // createAlbumAsync creates the album and adds the first asset in one call
      albumCache = await MediaLibrary.createAlbumAsync(ALBUM_NAME, asset, false);
    }
  }

  return true;
}
