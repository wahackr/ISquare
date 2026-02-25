import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const MAX_SOURCE_SIZE = 1080;

/**
 * Opens the device photo library and lets the user pick one or more images.
 * Each image is converted to JPEG and resized to at most MAX_SOURCE_SIZE px
 * on the long edge. This ensures:
 *   - HEIC / HEIF iPhone photos are converted to JPEG (canvas-compatible)
 *   - Base64 payload passed to WebView stays manageable in size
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

  // Convert each photo to a canvas-safe JPEG at a manageable resolution
  const processed = await Promise.all(
    result.assets.map(async (asset) => {
      const longEdge = Math.max(asset.width || 1, asset.height || 1);
      const scale = longEdge > MAX_SOURCE_SIZE ? MAX_SOURCE_SIZE / longEdge : 1;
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
    }),
  );

  return processed;
}
