import { useCallback, useState } from "react";
import { Alert, Linking } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Location from "expo-location";
import type { MyLocation } from "@/lib/bus/rules";

/**
 * The viewer's own position, for the blue dot on the bus map. It is read only while the map is on
 * screen and never leaves the phone. Permission is asked when the user taps the location button.
 */
export function useMyLocation() {
  const [allowed, setAllowed] = useState(false);
  const [location, setLocation] = useState<MyLocation | null>(null);

  useFocusEffect(
    useCallback(() => {
      let watch: Location.LocationSubscription | null = null;
      let left = false;

      const begin = async () => {
        // Allowed on an earlier visit: show the dot without asking again
        const granted = allowed || (await Location.getForegroundPermissionsAsync()).granted;
        if (!granted || left) return;
        const started = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 3_000, distanceInterval: 3 },
          ({ coords }) => setLocation({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy })
        );
        if (left) started.remove();
        else watch = started;
      };
      // The GPS can be off. The map works without the dot.
      begin().catch(() => undefined);

      return () => {
        left = true;
        watch?.remove();
      };
    }, [allowed])
  );

  /** Resolves true when the dot is on, or will be in a moment. */
  const request = useCallback(async (): Promise<boolean> => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Location is off for this app", "Allow location to see yourself on the bus map. It stays on your phone.", [
          { text: "Not now", style: "cancel" },
          ...(permission.canAskAgain ? [] : [{ text: "Open settings", onPress: () => void Linking.openSettings() }]),
        ]);
        return false;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        Alert.alert("Turn on location", "Your phone's location (GPS) is off. Turn it on and tap the button again.");
        setAllowed(false);
        return false;
      }
      setAllowed(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { location, request };
}
