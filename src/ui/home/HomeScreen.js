import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { pickPhotos } from '../../libs/photoPickerUtils';
import { getSquareSize, saveImageToGallery } from '../../libs/squareUtils';
import PhotoGrid from './PhotoGrid';
import WebViewCompositor from './WebViewCompositor';

export default function HomeScreen() {
  const [photos, setPhotos] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const compositorRef = useRef(null);

  const handlePickPhotos = async () => {
    try {
      const assets = await pickPhotos();
      if (assets) {
        setPhotos(assets);
        setProgress(0);
      }
    } catch (err) {
      Alert.alert('Permission Required', err.message);
    }
  };

  const handleConvert = async () => {
    if (photos.length === 0) return;

    setProcessing(true);
    setProgress(0);

    let savedCount = 0;
    const errors = [];

    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      try {
        const size = getSquareSize(photo.width, photo.height);

        // Composite the image to a square JPEG via the hidden WebView canvas
        const fileUri = await compositorRef.current.process(photo, size);

        // Save the resulting file to the device gallery
        await saveImageToGallery(fileUri);

        savedCount++;
      } catch (err) {
        console.warn(`Failed to process photo ${i + 1}:`, err);
        errors.push(`Photo ${i + 1}: ${err.message}`);
      }

      setProgress(i + 1);
    }

    setProcessing(false);

    const errorMsg =
      errors.length > 0 ? `\n\n${errors.length} photo(s) failed.` : '';
    Alert.alert(
      'Done',
      `${savedCount} of ${photos.length} photo(s) saved to your gallery.${errorMsg}`,
    );
  };

  const hasPhotos = photos.length > 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      {/* Off-screen WebView canvas compositor — always mounted */}
      <WebViewCompositor ref={compositorRef} />

      <View style={styles.header}>
        <Text style={styles.title}>ISquare</Text>
        <Text style={styles.subtitle}>Square photo converter for Instagram</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Pick photos button */}
        <TouchableOpacity
          style={[styles.btn, styles.btnPrimary]}
          onPress={handlePickPhotos}
          disabled={processing}
        >
          <Text style={styles.btnTextPrimary}>
            {hasPhotos ? `Change Photos (${photos.length} selected)` : 'Pick Photos'}
          </Text>
        </TouchableOpacity>

        {/* Preview grid */}
        {hasPhotos && (
          <>
            <Text style={styles.sectionLabel}>
              Preview — white padding added to make each photo square
            </Text>
            <PhotoGrid photos={photos} />
          </>
        )}

        {/* Progress */}
        {processing && (
          <View style={styles.progressRow}>
            <ActivityIndicator size="small" color="#0095f6" />
            <Text style={styles.progressText}>
              Saving {progress} / {photos.length}…
            </Text>
          </View>
        )}

        {/* Convert & Save CTA */}
        {hasPhotos && (
          <TouchableOpacity
            style={[styles.btn, styles.btnConvert, processing && styles.btnDisabled]}
            onPress={handleConvert}
            disabled={processing}
          >
            <Text style={styles.btnTextConvert}>
              {processing
                ? `Converting… (${progress}/${photos.length})`
                : `Convert & Save ${photos.length} Photo${photos.length > 1 ? 's' : ''}`}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  btn: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#0095f6',
  },
  btnTextPrimary: {
    color: '#0095f6',
    fontWeight: '600',
    fontSize: 15,
  },
  btnConvert: {
    backgroundColor: '#0095f6',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnTextConvert: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  sectionLabel: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    fontSize: 12,
    color: '#888',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8,
  },
  progressText: {
    fontSize: 14,
    color: '#555',
  },
});
