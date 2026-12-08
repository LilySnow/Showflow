# Media module

Pictures and videos from the library's `Media/` folder.

- **Media bar (bottom):** click a thumbnail to show it *behind* the current
  lyrics (`actions.showBackground`). **+** adds it to the playlist, **×**
  moves the file to the Trash (asks first; it disappears for the whole team).
- **Playlist item:** `{ "type": "media", "mediaId": "sunrise.jpg" }`. As a
  playlist item it is one cue that sets the background and clears the lyrics,
  for example a video before the service.
- Darken, play/pause, loop and sound are core controls (bottom left), because
  any module can set a background.
