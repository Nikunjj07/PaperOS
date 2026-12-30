// Never forward a sender's full URL or share/tracking parameters.
export const trackIdPattern = /^[a-zA-Z0-9]{22}$/;
export function spotifyTrackId(value: string) {
  try {
    const url = new URL(value);
    if (
      url.origin !== "https://open.spotify.com" ||
      url.username ||
      url.password
    )
      return null;
    const id = url.pathname.match(
      /^\/(?:intl-[a-z]+\/)?track\/([^/]+)\/?$/,
    )?.[1];
    return id && trackIdPattern.test(id) ? id : null;
  } catch {
    return null;
  }
}
export type TrackInfo = {
  title: string;
  artist: string;
  details: string;
  cover: string | null;
};
