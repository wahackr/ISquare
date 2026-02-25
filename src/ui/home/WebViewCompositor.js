import * as FileSystem from 'expo-file-system/legacy';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import WebView from 'react-native-webview';

/**
 * Invisible WebView-based canvas compositor.
 *
 * Usage:
 *   const compositorRef = useRef(null);
 *   ...
 *   <WebViewCompositor ref={compositorRef} />
 *   ...
 *   const fileUri = await compositorRef.current.process(photo, size);
 *
 * `process(photo, size)` returns a Promise that resolves with a local
 * file:// URI pointing to the square JPEG in the app's cache directory.
 */

const HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;padding:0;background:#000">
  <canvas id="c"></canvas>
  <script>
    function processImage(dataUrl, size) {
      var canvas = document.getElementById('c');
      canvas.width  = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');

      var img = new Image();
      img.onload = function () {
        // White background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        // Scale image to fit inside square (contain)
        var scale = Math.min(size / img.width, size / img.height);
        var w = Math.round(img.width  * scale);
        var h = Math.round(img.height * scale);
        var x = Math.round((size - w) / 2);
        var y = Math.round((size - h) / 2);
        ctx.drawImage(img, x, y, w, h);

        var result = canvas.toDataURL('image/jpeg', 0.95);
        window.ReactNativeWebView.postMessage(result);
      };
      img.onerror = function () {
        window.ReactNativeWebView.postMessage('ERROR:Failed to load image onto canvas');
      };
      img.src = dataUrl;
    }

    // Receive commands from React Native (iOS uses window, Android uses document)
    function onRNMessage(e) {
      try {
        var data = JSON.parse(e.data);
        if (data.type === 'process') {
          processImage(data.dataUrl, data.size);
        }
      } catch (err) {
        window.ReactNativeWebView.postMessage('ERROR:' + err.message);
      }
    }
    document.addEventListener('message', onRNMessage);
    window.addEventListener('message', onRNMessage);
  </script>
</body>
</html>
`;

const WebViewCompositor = forwardRef(function WebViewCompositor(_, ref) {
  const webviewRef = useRef(null);
  // Holds { resolve, reject } for the currently in-flight process() call
  const pendingRef = useRef(null);
  // Resolves when the WebView has finished loading its HTML
  const readyPromiseRef = useRef(null);
  const readyResolveRef = useRef(null);

  // Initialise the ready promise once on mount
  if (!readyPromiseRef.current) {
    readyPromiseRef.current = new Promise((resolve) => {
      readyResolveRef.current = resolve;
    });
  }

  useImperativeHandle(ref, () => ({
    /**
     * Convert a single image to a square JPEG with white padding.
     * @param {{ uri: string, width: number, height: number, mimeType?: string }} photo
     * @param {number} size - side length of the output square in pixels
     * @returns {Promise<string>} local file:// URI of the saved square JPEG
     */
    async process(photo, size) {
      // Wait until the WebView HTML has fully loaded
      await readyPromiseRef.current;

      // Read the photo file as base64 so we can pass it into the WebView canvas
      const base64 = await FileSystem.readAsStringAsync(photo.uri, {
        encoding: 'base64',
      });
      const mime = photo.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${base64}`;

      return new Promise((resolve, reject) => {
        // Timeout so a silent WebView failure doesn't hang forever
        const timer = setTimeout(() => {
          if (pendingRef.current) {
            pendingRef.current = null;
            reject(new Error('Compositor timed out'));
          }
        }, 30000);

        pendingRef.current = {
          resolve: (v) => { clearTimeout(timer); resolve(v); },
          reject: (e) => { clearTimeout(timer); reject(e); },
        };

        // postMessage is designed for large payloads — no size limit issues
        // unlike injectJavaScript which has ~1 MB limit on iOS WKWebView
        webviewRef.current.postMessage(
          JSON.stringify({ type: 'process', dataUrl, size }),
        );
      });
    },
  }));

  const handleMessage = async (event) => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;

    const data = event.nativeEvent.data;

    if (data.startsWith('ERROR:')) {
      pending.reject(new Error(data.slice(6)));
      return;
    }

    // data is a data:image/jpeg;base64,xxxx URL returned by canvas.toDataURL()
    try {
      const base64 = data.replace(/^data:image\/jpeg;base64,/, '');
      const fileUri = `${FileSystem.cacheDirectory}square_${Date.now()}.jpg`;
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: 'base64',
      });
      pending.resolve(fileUri);
    } catch (err) {
      pending.reject(err);
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        ref={webviewRef}
        source={{ html: HTML }}
        style={styles.webview}
        onMessage={handleMessage}
        onLoadEnd={() => {
          // Signal that the WebView is ready to receive messages
          if (readyResolveRef.current) {
            readyResolveRef.current();
            readyResolveRef.current = null;
          }
        }}
        javaScriptEnabled
        originWhitelist={['*']}
        scrollEnabled={false}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  // Off-screen but given real dimensions so iOS WKWebView initialises fully.
  // Never visible to the user.
  hidden: {
    position: 'absolute',
    top: -9999,
    left: 0,
    width: 300,
    height: 300,
    overflow: 'hidden',
  },
  webview: {
    width: 300,
    height: 300,
  },
});

export default WebViewCompositor;
