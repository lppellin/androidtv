import React, { useState, useRef, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated, Dimensions, Platform, TVEventHandler, FlatList, Image } from 'react-native';
import { WebView } from 'react-native-webview';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';

// Channel Data
import channelsData from './channels.json';

// Channel Data
const CHANNELS = channelsData;

const getAutoplayUrl = (url) => {
  if (url.includes('autoplay')) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}autoplay=1&muted=0`;
};

const runScript = `
  setInterval(() => {
    const closeBtn = document.querySelector('.vip-modal-close');
    if (closeBtn) {
      closeBtn.click();
    }
  }, 1000);
  true;
`;

export default function App() {
  const [currentChannel, setCurrentChannel] = useState(CHANNELS[0]);
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const tvEventHandler = useRef(null);

  // Use refs for current state to access inside event listeners without dependency cycles
  const isMenuOpenRef = useRef(isMenuOpen);
  useEffect(() => { isMenuOpenRef.current = isMenuOpen; }, [isMenuOpen]);

  const openMenu = useCallback(() => {
    if (isMenuOpenRef.current) return; // Already open
    setIsMenuOpen(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [slideAnim]);

  const closeMenu = useCallback(() => {
    if (!isMenuOpenRef.current) return; // Already closed
    Animated.timing(slideAnim, {
      toValue: -450,
      duration: 300,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => setIsMenuOpen(false));
  }, [slideAnim]);

  const toggleMenu = useCallback(() => {
    if (isMenuOpenRef.current) {
      closeMenu();
    } else {
      openMenu();
    }
  }, [closeMenu, openMenu]);

  useEffect(() => {
    // Initial Open
    openMenu();

    // Web Key Listener
    if (Platform.OS === 'web') {
      const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
          // If menu is closed, Open it. 
          // If menu is open, maybe Select? (Handled by TouchableOpacity onPress usually)
          // User requested: "When pressing ok (enter) open channel list"
          openMenu();
        }
      };
      // Attach to window
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    } else if (Platform.isTV) {
      // Native TV Event Listener
      if (TVEventHandler) {
        tvEventHandler.current = new TVEventHandler();
        tvEventHandler.current.enable(this, function (cmp, evt) {
          if (evt && (evt.eventType === 'select' || evt.eventType === 'center')) {
            openMenu();
          }
        });
      }
      return () => {
        if (tvEventHandler.current) {
          tvEventHandler.current.disable();
        }
      };
    }
  }, [openMenu]); // Added openMenu to deps, but openMenu is stable via useCallback

  const handleChannelSelect = (channel) => {
    setCurrentChannel(channel);
    closeMenu();
    // On Web/iframe, direct manipulation to 'click' inside is blocked by CORS.
    // However, re-rendering the iframe/webview usually triggers autoplay if allowed.
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      {/* Video Player Background */}
      <View style={styles.videoContainer}>
        {Platform.OS === 'web' ? (
          <iframe
            key={currentChannel.id} // Re-render to enforce reload/autoplay attempt
            src={getAutoplayUrl(currentChannel.url)}
            style={{ width: '100%', height: '100%', border: 'none' }}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <WebView
            key={currentChannel.id}
            source={{ uri: getAutoplayUrl(currentChannel.url) }}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowsFullscreenVideo={true}
            mediaPlaybackRequiresUserAction={false}
            backgroundColor="black"
            injectedJavaScript={runScript}
          />
        )}
      </View>

      {/* Toggle Button (Visible when menu is closed) */}
      {!isMenuOpen && (
        <TouchableOpacity style={styles.menuButton} onPress={toggleMenu}>
          <BlurView intensity={50} tint="dark" style={styles.menuButtonBlur}>
            <Ionicons name="menu" size={32} color="white" />
          </BlurView>
        </TouchableOpacity>
      )}

      {/* Side Menu Overlay */}
      {/* We keep it mounted but animate it off-screen, or use conditional rendering if we want to unmount. 
          For smoother animation, keeping it mounted is better, but visibility matters for touches. 
          The 'isMenuOpen' state here controls the React render, but standard pattern for slide menus 
          often keeps them rendered but translated off screen. 
          Example above updates state AFTER animation to unmount/hide? 
          Actually, let's keep it mounted to allow sliding back in instantly. */}
      <Animated.View style={[
        styles.sideMenuContainer,
        { transform: [{ translateX: slideAnim }] }
      ]}>
        <BlurView intensity={80} tint="dark" style={styles.sideMenuBlur}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuTitle}>TV APP</Text>
            <TouchableOpacity onPress={toggleMenu}>
              <Ionicons name="close" size={28} color="white" />
            </TouchableOpacity>
          </View>

          <View style={styles.channelList}>
            <FlatList
              data={CHANNELS}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.channelItem,
                    currentChannel.id === item.id && styles.activeChannel
                  ]}
                  onPress={() => handleChannelSelect(item)}
                >
                  <Image
                    source={{ uri: item.imgUrl }}
                    style={styles.channelLogo}
                    resizeMode="contain"
                  />
                  <Text style={[
                    styles.channelText,
                    currentChannel.id === item.id && styles.activeChannelText
                  ]}>{item.name}</Text>
                </TouchableOpacity>
              )}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 20 }}
            />
          </View>

          {/* <View style={styles.footer}>
            <Text style={styles.footerText}>Select a channel</Text>
          </View> */}
        </BlurView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  videoContainer: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuButton: {
    position: 'absolute',
    top: 40,
    left: 20,
    zIndex: 10,
    borderRadius: 8,
    overflow: 'hidden',
  },
  menuButtonBlur: {
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  sideMenuContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 450,
    zIndex: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 5,
      height: 0,
    },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 20,
  },
  sideMenuBlur: {
    flex: 1,
    paddingTop: 50,
    paddingHorizontal: 20,
  },
  menuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 40,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  menuTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  channelList: {
    flex: 1,
  },
  channelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 15,
    marginBottom: 12,
    marginLeft: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  channelLogo: {
    width: 60,
    height: 40,
    marginRight: 15,
  },
  activeChannel: {
    backgroundColor: 'rgba(229, 9, 20, 0.8)', // Netflix Red transparent
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  channelText: {
    color: '#ccc',
    fontSize: 28,
    fontWeight: '600',
  },
  activeChannelText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  footer: {
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  footerText: {
    color: '#888',
    textAlign: 'center',
    fontSize: 12,
  }
});
