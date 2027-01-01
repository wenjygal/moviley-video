# Editing a project

A project is one page, `index.html`, with one paused GSAP timeline. `render.mjs` moves the timeline frame by frame and photographs it.

## Where things are

| To change | Edit |
|---|---|
| Headline text | `<div class="hl">` blocks. Each line is a `.ln`. `light` = navy text for the white half, `y` = yellow line, `b` = blue line |
| Scene times | the blocks marked `// S1`, `// S2` ... Times are seconds from the start |
| Length | `data-duration` on `#root` and `#stage`, and the last `tl.set({}, {}, N)` |
| Drawings | SVG built by `el(...)`. Newsletter icons are in `ICON`; add one with the same size (about 250 x 190 around 0,0) |
| Figure (data) | `#num`, the `fromTo(c, ...)` counter, and `LIT` / `PART` below |
| Proposals (data) | `#p1` to `#p4`. Fewer than four breaks the logo, so combine or choose another ending |
| Sound | the `<audio>` tags: `data-start`, `data-duration`, `data-media-start`, `data-volume` |

Helpers: `show(el, t)` zoom in, `hide(el, t)` zoom out, `head("#h2", firstLine, otherLines, exit)` in the newsletter template.

## The 100 windows (data)

Each window is one percent. `LIT` holds the windows that stay lit and `PART` is the one that is partly lit. For 85.8%: 14 lit windows and 0.2 of another. For a whole number, set the partial width to 0 and adjust `LIT` so that lit + dark = 100. Change the counter's end value to match, and the sign on the building if the subject is not משרד החינוך.

## Music

`new-video.sh` downloads the track and cuts it. If it prints `NO MUSIC`, the network is blocked: ask the user to download https://assets.mixkit.co/music/33/33.mp3 and attach it, then run `bash scripts/get-music.sh <project>/assets <file.mp3>`. Without it the video renders with sound effects only; say so when sending it.

`assets/music-22s.m4a` opens up at 9.3 s and `assets/music-29s.m4a` at 11.7 s. Put the change from night to day on that moment. The loudness of the finished video should be between -14 and -18 LUFS (printed after a render).

Track: "Motivating Mornings", Ahjay Stelino, [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree). Allowed in web and social video and in online ads, no credit needed. Not for TV or radio. Don't share the music as a file of its own, which is why it is not in this folder. Sound effects: [Pixabay Content License](https://pixabay.com/service/license-summary/). For other music use the same kind of licence and check its text, never a song found online.

## Mistakes already made once

- Starting states go in `gsap.set`, outside the timeline. A `tl.set` at 0 does not show on the first frame.
- Give a scaled SVG drawing `transformOrigin: "50% 50%"` once, before any tween. Otherwise it grows from its corner and sits off centre.
- Things inside the envelope must move with it, or they show under it.
- A counter's text in the HTML is its first value, not its last, or the result flashes before the count.
- No `Date.now()`, no `Math.random()`, no CSS animations. Every frame must depend only on the timeline.
- Keep `#root` at 1080px by 1920px.
