import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, useWindowDimensions } from "react-native";
import LottieView from "lottie-react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

/** Same colour as the animation's background and the native splash, so the hand-off is invisible. */
export const SPLASH_BACKGROUND = "#FDFDFD";

/** Width of the animation as a share of the screen width. Lower = smaller logo. */
const LOGO_SCALE = 0.6;
/** The animation artboard is 1080x1920. */
const ARTBOARD_RATIO = 1920 / 1080;

const FADE_MS = 350;
/** If the animation never reports it finished, do not trap the user behind it. */
const MAX_WAIT_MS = 6000;
const REDUCED_MOTION_HOLD_MS = 600;

interface AnimatedSplashProps {
  /** Fonts are loaded and the session check is done. */
  appReady: boolean;
  /** The overlay has faded out and can be removed. */
  onDone: () => void;
}

/**
 * The KU UMS logo animation shown when the app opens. It plays once on top of
 * the app while it loads, then fades away as soon as both the animation and
 * the app are ready. With "reduce motion" on, it shows the finished logo briefly instead.
 */
export function AnimatedSplash({ appReady, onDone }: AnimatedSplashProps) {
  const { width } = useWindowDimensions();
  const logoWidth = width * LOGO_SCALE;
  const [opacity] = useState(() => new Animated.Value(1));
  const [finished, setFinished] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => active && setReduceMotion(enabled))
      .catch(() => active && setReduceMotion(false));
    return () => {
      active = false;
    };
  }, []);

  // Safety net, and the short hold used instead of the animation under "reduce motion".
  useEffect(() => {
    if (reduceMotion === null) return;
    const timer = setTimeout(() => setFinished(true), reduceMotion ? REDUCED_MOTION_HOLD_MS : MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  useEffect(() => {
    if (!finished || !appReady) return;
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(({ finished: done }) => {
      if (done) onDone();
    });
  }, [finished, appReady, opacity, onDone]);

  // The native splash has the same plain background, so it can go as soon as this view exists.
  const hideNativeSplash = useCallback(() => void SplashScreen.hideAsync().catch(() => undefined), []);
  const markFinished = useCallback(() => setFinished(true), []);

  return (
    <Animated.View
      onLayout={hideNativeSplash}
      pointerEvents="auto"
      accessibilityLabel="KU UMS is loading"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: SPLASH_BACKGROUND, opacity, zIndex: 100, alignItems: "center", justifyContent: "center" },
      ]}
    >
      <StatusBar style="dark" />
      {reduceMotion !== null && (
        <LottieView
          source={require("../../assets/animations/ku_ums_splash.json")}
          autoPlay={!reduceMotion}
          progress={reduceMotion ? 1 : undefined}
          loop={false}
          resizeMode="contain"
          onAnimationFinish={markFinished}
          onAnimationFailure={markFinished}
          style={{ width: logoWidth, height: logoWidth * ARTBOARD_RATIO }}
        />
      )}
    </Animated.View>
  );
}
