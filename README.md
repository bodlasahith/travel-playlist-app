# Jukebox

**Type where you're going, pick a few genres, and get a Spotify playlist that lasts exactly as long as the drive.**

https://github.com/bodlasahith/TravelPlaylistApp/assets/56140222/7fac6e78-915a-47c6-bdf1-3e0fba77b109

Jukebox is an Expo / React Native app. It asks Google Maps how long your trip
takes (or uses a duration you enter), pulls tracks from your chosen genres plus
your own Spotify top tracks, and saves a playlist sized to the drive into your
Spotify account. Works for road trips, commutes, or a long walk.

## How it works

1. **Where are you going?** Your location comes from `expo-location`; the
   destination is geocoded with the Google Geocoding API and both are pinned on
   a `react-native-maps` map.
2. **How long is the trip?** The Google Directions API returns the drive time
   in seconds. You can override it with hours/minutes.
3. **What should it sound like?** For each selected genre the app runs a
   Spotify search (`genre:"<name>"`), adds your top tracks so the mix sounds
   like you, de-duplicates and shuffles the pool, then takes tracks until their
   total length covers the trip.
4. **Save it.** A playlist is created in your account and filled in batches of
   100 tracks.

### What's technically interesting

- **Fitting music to a time budget:** the playlist length comes from route
  time, not a fixed track count.
- **Life after `/recommendations`:** Spotify retired its recommendations and
  genre-seed endpoints for apps without extended access in Nov 2024. Jukebox
  builds its own candidate pool from search + top tracks instead.
- **No secret in the app:** Spotify login uses the Authorization Code flow with
  PKCE, so no client secret ships inside the mobile bundle.

## Quickstart

Requirements: Node 22.13+, the current Expo Go app (the project is on Expo
SDK 58) or a simulator, a Spotify developer
app, and a Google Maps Platform key with the Geocoding and Directions APIs
enabled.

1. Clone and install:
   ```bash
   git clone https://github.com/bodlasahith/travel-playlist-app.git
   cd travel-playlist-app
   npm install
   ```
2. In the [Spotify developer dashboard](https://developer.spotify.com/dashboard),
   add the redirect URI `myapp://redirect` to your app. **In Expo Go** the
   redirect is `exp://<your-computer's-LAN-IP>:8081/--/redirect` instead; the
   exact value is printed in the Metro log as `Spotify redirect URI:` when the
   app starts, so add that one too. Spotify apps in development mode only work
   for users you've added to the app's allowlist.
3. Create `env.js` in the project root (it's git-ignored):
   ```js
   export const SPOTIFY_CLIENT_ID = "your-spotify-client-id";
   export const GOOGLE_MAPS_API_KEY = "your-google-maps-key";
   ```
   No Spotify client secret is needed.
4. Start it:
   ```bash
   npm start
   ```
   Then open it in Expo Go or a simulator, log in with Spotify, type a
   destination, press Enter, and tap **Create Playlist**.

## What's next

Group road-trip features (queue voting, pass-the-aux turns, route-aware
playlists, a trip recap) are being explored in [ROADTRIP_IDEAS.md](ROADTRIP_IDEAS.md).
