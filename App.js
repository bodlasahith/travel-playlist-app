import {
  Alert,
  View,
  Button,
  TextInput,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
} from "react-native";
import React, { useState, useEffect, useRef } from "react";
import MapView, { Marker } from "react-native-maps";
import axios from "axios";
import * as AuthSession from "expo-auth-session";
import * as Location from "expo-location";
import * as WebBrowser from "expo-web-browser";
import { SPOTIFY_CLIENT_ID, GOOGLE_MAPS_API_KEY } from "./env";

// PKCE flow: no client secret ships inside the app bundle.
const clientId = SPOTIFY_CLIENT_ID;
// myapp://redirect in a development/store build; in Expo Go this becomes
// exp://<your-ip>:8081/--/redirect, which also has to be added to the
// Spotify app's redirect URIs (it's logged at startup).
const redirectUri = AuthSession.makeRedirectUri({ scheme: "myapp", path: "redirect" });
console.log("Spotify redirect URI:", redirectUri);

const googleAPIkey = GOOGLE_MAPS_API_KEY;

// Spotify retired /recommendations and /recommendations/available-genre-seeds
// for apps without extended access (Nov 2024), so the genre list lives here
// and tracks come from genre search plus the listener's own top tracks.
const GENRES = [
  "pop", "rock", "hip-hop", "r&b", "indie", "alternative", "country", "edm",
  "house", "jazz", "soul", "funk", "classical", "metal", "punk", "folk",
  "latin", "reggaeton", "k-pop", "afrobeats", "blues", "reggae", "lo-fi",
  "disco", "singer-songwriter", "soundtrack",
];

const SPOTIFY_PAGE_SIZE = 10; // small pages work under every Spotify quota tier

const shuffle = (items) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const discovery = {
  authorizationEndpoint: "https://accounts.spotify.com/authorize",
  tokenEndpoint: "https://accounts.spotify.com/api/token",
};

const App = () => {
  const [accessToken, setAccessToken] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [destination, setDestination] = useState("");
  const [markerPosition, setMarkerPosition] = useState(null);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [region, setRegion] = useState({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [isGenreModalOpen, setIsGenreModalOpen] = useState(false);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [enteredHours, setEnteredHours] = useState("");
  const [enteredMinutes, setEnteredMinutes] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const logoOpacity = useRef(new Animated.Value(0)).current;
  const nameOpacity = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(nameOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(subtitleOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(buttonOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission to access location was denied");
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      setCurrentPosition({ latitude, longitude });
      setRegion({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      });
    })();
  }, []);

  useEffect(() => {
    if (markerPosition) {
      setRegion({
        latitude: markerPosition.latitude,
        longitude: markerPosition.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      });
    }
  }, [markerPosition]);

  WebBrowser.maybeCompleteAuthSession();

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId,
      redirectUri,
      scopes: [
        "user-read-email",
        "user-library-read",
        "user-read-recently-played",
        "user-top-read",
        "playlist-read-private",
        "playlist-read-collaborative",
        "playlist-modify-public",
      ],
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
      extraParams: {
        show_dialog: true,
      },
    },
    discovery
  );

  const getToken = async (code) => {
    try {
      const tokenResult = await AuthSession.exchangeCodeAsync(
        {
          clientId,
          code,
          redirectUri,
          extraParams: { code_verifier: request?.codeVerifier },
        },
        discovery
      );
      setAccessToken(tokenResult.accessToken);
      setIsAuthenticated(true);
    } catch (error) {
      console.error("Spotify token exchange failed:", error);
      Alert.alert("Spotify login failed", "Please try logging in again.");
    }
  };

  useEffect(() => {
    if (response?.type === "success") {
      const { code } = response.params;
      getToken(code);
    }
  }, [response]);

  const handleDestinationSubmit = async () => {
    if (destination.trim().length === 0) return;

    try {
      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(destination)}&key=${googleAPIkey}`
      );

      if (response.data.results.length > 0) {
        const location = response.data.results[0].geometry.location;

        setMarkerPosition({
          latitude: location.lat,
          longitude: location.lng,
        });
      }
    } catch (error) {
      console.error("Error fetching the destination coordinates:", error);
    }
  };

  const getTravelTime = async (origin, destination) => {
    try {
      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}&key=${googleAPIkey}`
      );

      if (response.data.status === "OK" && response.data.routes.length > 0) {
        const travelTime = response.data.routes[0].legs[0].duration.value;
        return travelTime;
      } else {
        console.error("Error in response from Directions API:", response.data);
        throw new Error("No routes found");
      }
    } catch (error) {
      console.error("Error fetching travel time:", error);
      throw error;
    }
  };

  const spotifyGet = async (path) => {
    const res = await fetch(`https://api.spotify.com/v1${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Spotify API error on ${path}: ${res.status} ${res.statusText}`);
    }
    return res.json();
  };

  // Builds a pool of candidate tracks: a few pages of genre search for each
  // selected genre, plus the listener's top tracks so the mix feels like theirs.
  const fetchSongs = async (travelTime) => {
    const pool = new Map();
    const add = (track) => {
      if (track && track.uri && !track.is_local && !pool.has(track.uri)) {
        pool.set(track.uri, track);
      }
    };

    const targetMs = travelTime * 1000;
    // Rough page budget: ~3.5 min per track, spread across genres, with slack.
    const tracksNeeded = Math.ceil(targetMs / 210000) + 10;
    const pagesPerGenre = Math.min(
      10,
      Math.max(2, Math.ceil(tracksNeeded / SPOTIFY_PAGE_SIZE / selectedGenres.length) + 1)
    );

    for (const genre of selectedGenres) {
      for (let page = 0; page < pagesPerGenre; page++) {
        const q = encodeURIComponent(`genre:"${genre}"`);
        const offset = page * SPOTIFY_PAGE_SIZE;
        try {
          const data = await spotifyGet(
            `/search?q=${q}&type=track&limit=${SPOTIFY_PAGE_SIZE}&offset=${offset}`
          );
          const items = data.tracks?.items ?? [];
          items.forEach(add);
          if (items.length < SPOTIFY_PAGE_SIZE) break;
        } catch (error) {
          console.warn(`Genre search failed for ${genre}:`, error);
          break;
        }
      }
    }

    try {
      const top = await spotifyGet(`/me/top/tracks?limit=50&time_range=medium_term`);
      (top.items ?? []).forEach(add);
    } catch (error) {
      console.warn("Could not load top tracks:", error);
    }

    const songs = [];
    let totalDuration = 0;
    for (const track of shuffle([...pool.values()])) {
      if (totalDuration >= targetMs) break;
      songs.push(track);
      totalDuration += track.duration_ms;
    }
    return songs;
  };

  const getDestinationAddress = async () => {
    try {
      const currentPositionResponse = await axios.get(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${currentPosition.latitude},${currentPosition.longitude}&key=${googleAPIkey}`
      );
      const markerPositionResponse = await axios.get(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${markerPosition.latitude},${markerPosition.longitude}&key=${googleAPIkey}`
      );
      const currentPositionAddress = currentPositionResponse.data.results[0].formatted_address;
      const markerPositionAddress = markerPositionResponse.data.results[0].formatted_address;
      return {
        currentPositionAddress,
        markerPositionAddress,
      };
    } catch (error) {
      console.error("Error fetching destination addresses:", error);
      throw error;
    }
  };

  const createPlaylist = async () => {
    let travelTime;
    const hours = parseInt(enteredHours, 10) || 0;
    const minutes = parseInt(enteredMinutes, 10) || 0;
    if (hours > 0 || minutes > 0) {
      travelTime = hours * 3600 + minutes * 60;
    } else {
      if (!currentPosition || !markerPosition) {
        throw new Error("Set a destination (or enter a trip duration) first.");
      }
      const origin = `${currentPosition.latitude},${currentPosition.longitude}`;
      const destination = `${markerPosition.latitude},${markerPosition.longitude}`;

      travelTime = await getTravelTime(origin, destination);
    }

    const songs = await fetchSongs(travelTime);
    if (songs.length === 0) {
      throw new Error("Spotify returned no tracks for those genres. Try different ones.");
    }

    let description = "Playlist curated by Jukebox for your trip";
    if (currentPosition && markerPosition) {
      try {
        const locationAddresses = await getDestinationAddress();
        description = `Playlist curated for your trip from ${locationAddresses.currentPositionAddress} to ${locationAddresses.markerPositionAddress}`;
      } catch (error) {
        // Keep the generic description.
      }
    }

    const response = await fetch(`https://api.spotify.com/v1/me/playlists`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Travel Playlist",
        description,
        public: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Could not create the playlist (Spotify ${response.status}).`);
    }
    const playlist = await response.json();

    // The add-tracks endpoint accepts at most 100 URIs per request.
    const uris = songs.map((song) => song.uri);
    for (let i = 0; i < uris.length; i += 100) {
      const addRes = await fetch(`https://api.spotify.com/v1/playlists/${playlist.id}/tracks`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ uris: uris.slice(i, i + 100) }),
      });
      if (!addRes.ok) {
        throw new Error(`Could not add tracks to the playlist (Spotify ${addRes.status}).`);
      }
    }

    const minutesTotal = Math.round(songs.reduce((t, s) => t + s.duration_ms, 0) / 60000);
    Alert.alert("Playlist created!", `${songs.length} tracks, about ${minutesTotal} minutes.`);
  };

  const handleGenreChange = (genre) => {
    if (selectedGenres.includes(genre)) {
      setSelectedGenres(selectedGenres.filter((g) => g !== genre));
    } else {
      setSelectedGenres([...selectedGenres, genre]);
    }
  };

  const handleSubmit = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      await createPlaylist();
      closeGenreModal();
    } catch (error) {
      console.error("Playlist creation failed:", error);
      Alert.alert("Couldn't create the playlist", error.message);
    } finally {
      setIsCreating(false);
    }
  };

  const closeGenreModal = () => {
    setIsGenreModalOpen(false);
  };

  const openGenreModal = () => {
    setIsGenreModalOpen(true);
  };

  const closeHelpModal = () => {
    setIsHelpModalOpen(false);
  };

  const openHelpModal = () => {
    setIsHelpModalOpen(true);
  };

  return (
    <View style={styles.view}>
      <MapView style={styles.mapView} region={region}>
        {currentPosition && (
          <Marker coordinate={currentPosition} title="Your Location" pinColor="blue" />
        )}
        {markerPosition && (
          <Marker coordinate={markerPosition} title="Destination" pinColor="red" />
        )}
      </MapView>
      <TextInput
        style={styles.textInput}
        placeholder="Enter destination..."
        placeholderTextColor="gray"
        value={destination}
        onChangeText={setDestination}
        onSubmitEditing={handleDestinationSubmit}
      />
      {isAuthenticated ? null : (
        <View style={styles.fullScreenView}>
          <Animated.Image
            source={require("./assets/jukebox_logo.png")}
            style={[styles.logo, { opacity: logoOpacity }]}
          />
          <Animated.Text style={[styles.name, { opacity: nameOpacity }]}>Jukebox</Animated.Text>
          <Animated.Text style={[styles.subtitle, { opacity: subtitleOpacity }]}>
            Curate Your Journey
          </Animated.Text>
          <Animated.View style={{ opacity: buttonOpacity }}>
            <TouchableOpacity
              disabled={!request}
              onPress={() => {
                promptAsync();
              }}
              style={styles.loginButton}>
              <Text style={styles.loginButtonText}>Login with Spotify</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}
      {isGenreModalOpen ? (
        <View style={styles.genreModal}>
          <Text style={styles.title}>Enter trip duration (OPTIONAL)</Text>
          <Text style={styles.subtext}>Leave blank to use the drive time. Long trips work best with 2+ genres</Text>
          <TextInput
            style={styles.hoursInput}
            placeholder="hours"
            placeholderTextColor="gray"
            inputMode="numeric"
            value={enteredHours}
            onChangeText={setEnteredHours}
          />
          <TextInput
            style={styles.minutesInput}
            placeholder="minutes"
            placeholderTextColor="gray"
            inputMode="numeric"
            value={enteredMinutes}
            onChangeText={setEnteredMinutes}
          />
          <Text style={styles.title}>Select Genres</Text>
          <ScrollView style={styles.scrollView}>
            {GENRES.map((genre) => (
              <TouchableOpacity
                key={genre}
                style={styles.genreItem}
                onPress={() => handleGenreChange(genre)}>
                <Text
                  style={{
                    color: selectedGenres.includes(genre) ? "blue" : "black",
                    backgroundColor: selectedGenres.includes(genre) ? "lightblue" : "white",
                  }}>
                  {genre}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity
            disabled={isCreating || selectedGenres.length === 0}
            onPress={handleSubmit}
            style={styles.button}>
            <Text>{isCreating ? "Creating..." : "Create Playlist"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={closeGenreModal} style={styles.button}>
            <Text>Close</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          <Button
            disabled={destination.trim().length === 0}
            title="Create Playlist"
            onPress={openGenreModal}
          />
          <Button title="Open Help" onPress={openHelpModal} />
        </View>
      )}
      {isHelpModalOpen ? (
        <View style={styles.genreModal}>
          <Text style={styles.title}>Help</Text>
          <Text>1. Enter your destination in the search bar and press Enter.</Text>
          <Text>2. Click on Create Playlist to select genres.</Text>
          <Text>3. Select genres and click Create Playlist again.</Text>
          <Text>4. Your playlist will be created on Spotify.</Text>
          <TouchableOpacity onPress={closeHelpModal} style={styles.button}>
            <Text>Close</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  view: {
    flex: 1,
  },
  mapView: {
    flex: 1,
  },
  fullScreenView: {
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#191414",
  },
  logo: {
    width: 200,
    height: 300,
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    shadowOpacity: 0.3,
  },
  name: {
    color: "#FFFFFF",
    marginBottom: 20,
    fontSize: 60,
    fontWeight: "bold",
    textAlign: "center",
    textShadowColor: "rgba(255, 255, 255, 0.75)",
    textShadowRadius: 5,
  },
  subtitle: {
    color: "lightgray",
    marginBottom: 200,
    fontSize: 16,
    textAlign: "center",
  },
  loginButton: {
    backgroundColor: "#1DB954",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  textInput: {
    position: "absolute",
    top: 40,
    left: 10,
    right: 10,
    backgroundColor: "white",
    padding: 10,
    borderRadius: 5,
  },
  genreModal: {
    padding: 20,
    backgroundColor: "white",
    borderRadius: 10,
  },
  scrollView: {
    maxHeight: 200,
    marginBottom: 20,
    borderColor: "gray",
    borderWidth: 1,
    borderRadius: 5,
    padding: 5,
  },
  title: {
    fontSize: 20,
    marginBottom: 20,
  },
  subtext: {
    color: "gray",
    fontSize: 12,
    marginBottom: 10,
  },
  hoursInput: {
    marginBottom: 5,
    borderColor: "gray",
    borderWidth: 1,
    borderRadius: 5,
    padding: 5,
  },
  minutesInput: {
    marginBottom: 20,
    borderColor: "gray",
    borderWidth: 1,
    borderRadius: 5,
    padding: 5,
  },
  genreItem: {
    paddingVertical: 10,
  },
  button: {
    marginTop: 10,
    backgroundColor: "#ddd",
    padding: 10,
    borderRadius: 5,
  },
});

export default App;
