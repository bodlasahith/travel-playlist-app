# Group road-trip ideas

Jukebox today makes one playlist for one person. On a road trip the aux cord
is shared, and that's where the fun (and the arguments) happen. This doc lists
candidate features, how each fits the current app, and what it would cost.
**Pick 1–2 and the next run builds them.**

Constraints that shape all of these:
- Spotify apps in development mode only work for up to 5 allowlisted users, so
  anything where *every passenger* logs into Spotify won't scale. Ideas that
  need only the **driver's** (host's) Spotify login are much cheaper.
- Controlling playback (queue, skip) needs Spotify Premium on the host's
  account and the `user-modify-playback-state` scope.
- Anything multi-phone needs a tiny backend for shared state (e.g. a free
  Supabase / Firebase realtime table, or a small WebSocket server). Ideas
  marked *single phone* need none.

| # | Idea | What it is | Needs | Size |
|---|------|-----------|-------|------|
| 1 | **Pass the aux** | Everyone in the car adds their name + 2–3 genres or artists. The playlist interleaves picks so each person gets a turn every N songs, and the now-playing card says whose pick it is. | Single phone; host login only | S |
| 2 | **Route-aware playlist** | Split the trip into legs (Directions API already returns them). Each leg gets a vibe: chill for the first hour, high energy near the end, local artists when crossing into a new state/city. | Single phone; Directions `legs`/`steps`, artist search by place name | M |
| 3 | **Queue voting** | Passengers scan a QR code and open a web page (no Spotify login) that shows the next ~5 songs; thumbs up/down reorders or skips. | Backend for shared state + a small web page; host Premium for playback control | L |
| 4 | **Trip games** | Between songs: "Guess the year", "Who added this?", "Finish the lyric". Score per passenger, shown on the host phone. | Single phone for "Who added this?" (pairs with #1); others need track metadata only | M |
| 5 | **Trip recap** | At arrival: a shareable card with distance, hours, top genres, most-skipped song, whose picks got the most thumbs-up, the playlist link. | Single phone; view-shot / share sheet | S–M |
| 6 | **Arrival timing** | Re-check the ETA every few minutes; if traffic adds 20 minutes, append tracks so the music doesn't run out (and end on a chosen "arrival song"). | Single phone; Directions polling, playlist append | S–M |

## Recommendation

Start with **#1 Pass the aux + #5 Trip recap**. Both work on a single phone with
only the host's Spotify login, they share data (who picked what), and together
they turn "a playlist" into "our trip's playlist", which is also the thing
people would share. #6 is a small, useful follow-up. #3 (voting) is the most
fun but needs a backend and Premium, so it's best after the others prove out.

## Open questions for Sahith

- Which 1–2 to build first?
- Is Spotify Premium on the host account an acceptable requirement for
  playback-control features (#3, parts of #6)?
- Any appetite for a small backend (Supabase/Firebase), or keep Jukebox
  single-phone?
