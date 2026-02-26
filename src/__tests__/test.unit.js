import { getSquareSize, pickPhotos, processPhoto, saveImageToGallery } from '../libs';

const ImageManipulator = require('expo-image-manipulator');
const ImagePicker = require('expo-image-picker');
const MediaLibrary = require('expo-media-library');

// Mock the libs
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(),
  createAssetAsync: jest.fn(),
  getAlbumAsync: jest.fn(),
  createAlbumAsync: jest.fn(),
  addAssetsToAlbumAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));

describe('processPhoto', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns asset with updated uri, dimensions and mimeType from manipulator', async () => {
    // Arrange
    const asset = { uri: 'file://photo.heic', width: 800, height: 600, mimeType: 'image/heic' };
    ImageManipulator.manipulateAsync.mockResolvedValue({
      uri: 'file://photo.jpg',
      width: 800,
      height: 600,
    });

    // Act
    const result = await processPhoto(asset);

    // Assert
    expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith(
      'file://photo.heic',
      [],
      { compress: 0.92, format: 'jpeg' },
    );
    expect(result.uri).toBe('file://photo.jpg');
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
    expect(result.mimeType).toBe('image/jpeg');
  });

  it('does not resize when image is within the 1080px cap', async () => {
    // Arrange
    const asset = { uri: 'file://small.jpg', width: 800, height: 600 };
    ImageManipulator.manipulateAsync.mockResolvedValue({
      uri: 'file://small.jpg',
      width: 800,
      height: 600,
    });

    // Act
    await processPhoto(asset);

    // Assert — resize array should be empty (no resize action)
    expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith(
      'file://small.jpg',
      [],
      { compress: 0.92, format: 'jpeg' },
    );
  });

  it('scales down when the long edge exceeds 1080px', async () => {
    // Arrange
    const asset = { uri: 'file://large.jpg', width: 4000, height: 3000 };
    ImageManipulator.manipulateAsync.mockResolvedValue({
      uri: 'file://large.jpg',
      width: 1080,
      height: 810,
    });

    // Act
    await processPhoto(asset);

    // Assert — resize action with scaled dimensions
    expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith(
      'file://large.jpg',
      [{ resize: { width: 1080, height: 810 } }],
      { compress: 0.92, format: 'jpeg' },
    );
  });

  it('preserves all original asset fields alongside updated ones', async () => {
    // Arrange
    const asset = { uri: 'file://photo.jpg', width: 500, height: 500, fileName: 'photo.jpg', fileSize: 12345 };
    ImageManipulator.manipulateAsync.mockResolvedValue({
      uri: 'file://photo-out.jpg',
      width: 500,
      height: 500,
    });

    // Act
    const result = await processPhoto(asset);

    // Assert
    expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith(
      'file://photo.jpg',
      [],
      { compress: 0.92, format: 'jpeg' },
    );
    expect(result.fileName).toBe('photo.jpg');
    expect(result.fileSize).toBe(12345);
  });
});

describe('saveImageToGallery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('throws when gallery permission is denied', async () => {
    // Arrange
    MediaLibrary.requestPermissionsAsync.mockResolvedValue({ status: 'denied' });

    // Act & Assert
    await expect(saveImageToGallery('file://test.jpg')).rejects.toThrow(
      'Gallery permission denied',
    );
  });

  it('creates asset and new album when no album exists', async () => {
    // Arrange
    const fakeAsset = { id: 'asset-1' };
    const fakeAlbum = { id: 'album-1' };
    MediaLibrary.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
    MediaLibrary.createAssetAsync.mockResolvedValue(fakeAsset);
    MediaLibrary.getAlbumAsync.mockResolvedValue(null);
    MediaLibrary.createAlbumAsync.mockResolvedValue(fakeAlbum);

    // Act
    const result = await saveImageToGallery('file://test.jpg');

    // Assert
    expect(MediaLibrary.createAssetAsync).toHaveBeenCalledWith('file://test.jpg');
    expect(MediaLibrary.createAlbumAsync).toHaveBeenCalledWith('ISquare', fakeAsset, false);
    expect(result).toBe(true);
  });

  it('adds asset to existing album when album already exists', async () => {
    // Arrange
    const fakeAsset = { id: 'asset-2' };
    const fakeAlbum = { id: 'album-1' };
    MediaLibrary.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
    MediaLibrary.createAssetAsync.mockResolvedValue(fakeAsset);
    MediaLibrary.getAlbumAsync.mockResolvedValue(fakeAlbum);
    MediaLibrary.addAssetsToAlbumAsync.mockResolvedValue(true);

    // Act
    const result = await saveImageToGallery('file://test2.jpg');

    // Assert
    expect(MediaLibrary.addAssetsToAlbumAsync).toHaveBeenCalledWith(
      [fakeAsset],
      fakeAlbum,
      false,
    );
    expect(result).toBe(true);
  });

  it('adds asset to album found in library when cache is cold (lines 31-32)', async () => {
    // Arrange — reset modules so albumCache is null (cold start)
    jest.resetModules();
    const { saveImageToGallery: saveImageFresh } = require('../libs');
    const freshMediaLibrary = require('expo-media-library');
    const fakeAsset = { id: 'asset-3' };
    const fakeAlbum = { id: 'album-existing' };
    freshMediaLibrary.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
    freshMediaLibrary.createAssetAsync.mockResolvedValue(fakeAsset);
    freshMediaLibrary.getAlbumAsync.mockResolvedValue(fakeAlbum);
    freshMediaLibrary.addAssetsToAlbumAsync.mockResolvedValue(true);

    // Act
    const result = await saveImageFresh('file://test3.jpg');

    // Assert
    expect(freshMediaLibrary.getAlbumAsync).toHaveBeenCalledWith('ISquare');
    expect(freshMediaLibrary.addAssetsToAlbumAsync).toHaveBeenCalledWith(
      [fakeAsset],
      fakeAlbum,
      false,
    );
    expect(result).toBe(true);
  });
});

describe('getSquareSize', () => {
  it('returns the longer edge when both dimensions are below the cap', () => {
    // Arrange
    const width = 800;
    const height = 600;

    // Act
    const result = getSquareSize(width, height);

    // Assert
    expect(result).toBe(800);
  });

  it('returns the cap when the longer edge exceeds 1080', () => {
    // Arrange
    const width = 4000;
    const height = 3000;

    // Act
    const result = getSquareSize(width, height);

    // Assert
    expect(result).toBe(1080);
  });

  it('returns 1080 when both dimensions equal the cap', () => {
    // Arrange
    const width = 1080;
    const height = 1080;

    // Act
    const result = getSquareSize(width, height);

    // Assert
    expect(result).toBe(1080);
  });

  it('handles portrait images correctly', () => {
    // Arrange
    const width = 400;
    const height = 900;

    // Act
    const result = getSquareSize(width, height);

    // Assert
    expect(result).toBe(900);
  });
});

describe('pickPhotos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('throws when photo library permission is denied', async () => {
    // Arrange
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ status: 'denied' });

    // Act & Assert
    await expect(pickPhotos()).rejects.toThrow('Photo library permission denied');
  });

  it('returns null when user cancels the picker', async () => {
    // Arrange
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ status: 'granted' });
    ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: [] });

    // Act
    const result = await pickPhotos();

    // Assert
    expect(result).toBeNull();
  });

  it('returns null when no assets are selected', async () => {
    // Arrange
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ status: 'granted' });
    ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [] });

    // Act
    const result = await pickPhotos();

    // Assert
    expect(result).toBeNull();
  });

  it('returns processed assets when photos are picked', async () => {
    // Arrange
    const asset = { uri: 'file://photo.jpg', width: 800, height: 600 };
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ status: 'granted' });
    ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [asset] });
    ImageManipulator.manipulateAsync.mockResolvedValue({ uri: 'file://photo.jpg', width: 800, height: 600 });

    // Act
    const result = await pickPhotos();

    // Assert
    expect(result).toHaveLength(1);
    expect(ImageManipulator.manipulateAsync).toHaveBeenCalledWith(
      'file://photo.jpg',
      [],
      { compress: 0.92, format: 'jpeg' },
    );
    expect(result[0].mimeType).toBe('image/jpeg');
  });
});
