import { Dimensions, FlatList, Image, StyleSheet, View } from 'react-native';

const NUM_COLUMNS = 3;
const SCREEN_WIDTH = Dimensions.get('window').width;
const CELL_SIZE = Math.floor(SCREEN_WIDTH / NUM_COLUMNS);

/**
 * Displays a 3-column grid of selected photos.
 * Each cell shows a square preview with white background and `resizeMode="contain"`,
 * so the user sees exactly how the final converted square will look.
 *
 * Props:
 *   photos {ImagePicker.ImagePickerAsset[]} – array of image assets to display
 */
export default function PhotoGrid({ photos }) {
  if (!photos || photos.length === 0) return null;

  return (
    <FlatList
      data={photos}
      keyExtractor={(item, index) => item.uri + index}
      numColumns={NUM_COLUMNS}
      scrollEnabled={false}
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <Image
            source={{ uri: item.uri }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
