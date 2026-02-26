import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';

const ALBUM_NAME = 'ISquare';
const MAX_SIZE = 1080; // cap for both source processing and output square side length

// Cached album reference so we only call getAlbumAsync once per session
let albumCache = null;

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

  const asset = await MediaLibrary.createAssetAsync(uri);

  if (albumCache) {
    await MediaLibrary.addAssetsToAlbumAsync([asset], albumCache, false);
  } else {
    const existing = await MediaLibrary.getAlbumAsync(ALBUM_NAME);
    if (existing) {
      albumCache = existing;
      await MediaLibrary.addAssetsToAlbumAsync([asset], albumCache, false);
    } else {
      albumCache = await MediaLibrary.createAlbumAsync(ALBUM_NAME, asset, false);
    }
  }

  return true;
}

/**
 * Converts a single image asset to a canvas-safe JPEG, resized to at most
 * MAX_SOURCE_SIZE px on the long edge.
 *   - HEIC / HEIF iPhone photos are converted to JPEG (canvas-compatible)
 *   - Base64 payload passed to WebView stays manageable in size
 *
 * @param {ImagePicker.ImagePickerAsset} asset
 * @returns {Promise<ImagePicker.ImagePickerAsset>} processed asset with updated uri/dimensions
 */
export async function processPhoto(asset) {
  const longEdge = Math.max(asset.width || 1, asset.height || 1);
  const scale = longEdge > MAX_SIZE ? MAX_SIZE / longEdge : 1;
  const resize =
    scale < 1
      ? [{
        resize: {
          width: Math.round((asset.width || 1) * scale),
          height: Math.round((asset.height || 1) * scale),
        },
      }]
      : [];

  const manipulated = await ImageManipulator.manipulateAsync(
    asset.uri,
    resize,
    { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG },
  );

  return {
    ...asset,
    uri: manipulated.uri,
    width: manipulated.width,
    height: manipulated.height,
    mimeType: 'image/jpeg',
  };
}

/**
 * Opens the device photo library and lets the user pick one or more images.
 * Each picked image is passed through processPhoto() before being returned.
 *
 * @returns {Promise<ImagePicker.ImagePickerAsset[] | null>}
 *   Array of processed image assets, or null if the user cancelled.
 */
export async function pickPhotos() {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Photo library permission denied');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    allowsEditing: false,
    quality: 1,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  return Promise.all(result.assets.map(processPhoto));
}

/**
 * Returns the side length of the output square.
 * Uses the longer dimension of the source image, capped at MAX_SQUARE_SIZE.
 * @param {number} width  - source image width in pixels
 * @param {number} height - source image height in pixels
 * @returns {number}
 */
export function getSquareSize(width, height) {
  return Math.min(Math.max(width, height), MAX_SIZE);
}
