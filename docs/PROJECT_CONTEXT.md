# Letters from Everywhere

The Paper Post (`/daily-newspaper`) adds a daily English newspaper alongside the eight format cards. Select The Morning Post, The Curious Times, The Slow Times, The Afternoon Nonsense or The Personal Gazette. Weather uses a ten-city picker defaulting to Delhi. Previous issues opens a calendar of saved public editions. Journal fields are optional and stay local until explicitly sent or exported. The dashboard Newspaper tab supports direct manual printing and an optional private mailbox count.

Music blocks accept full HTTPS Spotify track links, including localized links and share parameters. The editor looks up the title, artists, album, year and duration, with optional cover inclusion. Fields remain editable. Playlists, albums and other supported providers use manual entry. Lyrics, timestamps and personal messages are always sender supplied.
PaperOS turns digital notes into physical discoveries on a Spenco CR40 SC03h (56 mm stock; 384 dots, ~8/mm, 12 dots padding, 1600 rows default). Windows Chrome/Edge and Android Chrome. Warm paper, vintage postal illustrations, restrained serif typography, touch and keyboard support.

The homepage offers Letter, Doodle, Postcard, Surprise, Music Memories, Location Souvenirs, Pocket Planetarium and Miniature Comic Strips. Existing Photograph, Music and Time Capsule links remain usable. All visitors can create, preview and download PNGs and PDFs, including when intake is paused. Sending and scheduling require an invitation on every format, including anonymous submissions.

Dashboard → Invitations: enter a private label, generate a single-use code and copy it before closing. Share it privately. The mailbox QR still points to the public site. Whoever redeems an unused code first unlocks sending in that browser on that hostname for up to 365 days. Use Replace for lost codes, cleared cookies or changed devices. Replace and Revoke immediately invalidate prior access; accepted mail stays queued. Anyone using an unlocked browser can send. The invitation label is never attached to mail.

Dashboard → Invitations: set limits when generating a code or choose **Edit limits** on an existing invitation. People can send back-to-back. Set letters per day (1–20), per week (1–140) or total across the life of that invitation. Leave any field blank to skip that limit. The entire mailbox accepts 20 letters per day. Daily counts reset at midnight IST and weeks start Monday at midnight IST. Anonymous and scheduled letters count when accepted. Downloads and previews remain public even after a limit is reached.

| Preset | Per day | Per week | Total |
| --- | ---: | ---: | ---: |
| Standard (default) | 3 | — | — |
| Close friend | 5 | 20 | — |
| Friend | 3 | 10 | — |
| Guest | 1 | 3 | — |
| One letter | — | — | 1 |
| No individual limits | — | — | — |

Any preset can be customized. Changing limits or replacing a code keeps previous usage. To allow more letters after a total limit is reached, increase or clear the total.

Miniature Comic Strips (`/miniature-comics`) offers random xkcd picks, shuffle, optional hover text and a personal message. Comics by Randall Munroe are for noncommercial use under [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/). [Thermal proof](comic-proof.png): [Pando, xkcd #2715](https://xkcd.com/2715/), resized and converted to monochrome.

One authorized owner sees counts only. Poll without payloads. Database UTC availability then creation then ID. Explicit Print Next claims and renders offscreen. Uncertain transfers need human resolution. Archive only confirmed deliveries. Reprints independent. Owner controls intake, paper, padding, dithering and effects. Only manual Text or Image profiles; default Image at software depth 4/7, regular text, contrast 100%, sharpness 0%. Monochrome uses fixed normal energy. Image can opt into experimental 16-shade preview and printing with capped grayscale energy and manual strip approval per connection and depth.

Music Memories lives at `/music-memories`. It shares Spotify lookup, artwork, scheduling and the private mailbox with Music letters. Each receipt can include a dedication (150 characters), a listening memory (240), a calendar date, a place (60), a favourite timestamp and a link QR. The listening date does not schedule delivery.

Location Souvenirs at `/location-souvenirs` offers Classic Souvenir (street map, coordinates, date and memory), Map Poster (large map with minimal text) and Memory Postcard (photo, small map and handwritten-style note). Search by place or enter decimal latitude, longitude. No GPS permission is requested.

Pocket Planetarium at `/pocket-planetarium` includes only Star Map, Moon Memory and Solar System Snapshot. Choose a date from 1900–2100, time in IST and optional dedication. Star Map also requires a place. [Digital print proof](planetarium-light-dark-illustrated.png).

The Visitor Archive, The Infinite Rabbit Hole and The Case File are upcoming. Defer multi-owner UI, native clients, tracking, voice, automation and bridges. Open: actual feed, resolution and BLE behaviour.

Defaults: intake and effects on, normal density, Atkinson photos, 12-dot padding (8–32), 1600-row bitmap (600–3200), plus 96-dot feed. Up to eight surprise blocks, three images including drawings, 500 combined characters including captions, locations and music labels. Signature 50, occasion/location 60, track/artist 80 each. Anonymous toggle clears signature and sender. Server accepts normalized PNG only. Owner session ends at access-token expiry. No published sender history.
