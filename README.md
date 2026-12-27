# Lucky Notes

A small, no-build music library. Without cloud sync, songs are saved in this browser. Connect a Supabase project to securely sync songs and folders between devices.

To run it, open `index.html` in a browser, or serve this folder locally:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Add MP3/audio or MP4 videos, record songs from a microphone, add cover photos, and organize your songs into up to six folders. A cover can be set for one song or as the garden cover for all songs, including future additions.

## GitHub Pages deployment

This site is deployed from the `main` branch by the GitHub Actions workflow in `.github/workflows/pages.yml`. After the workflow succeeds, it is available at [https://kanekitas217-alt.github.io/lucky-notes/](https://kanekitas217-alt.github.io/lucky-notes/). To deploy later changes, push them to `main` or run the workflow manually from the repository's Actions tab.

## Cloud sync setup

Cloud sync requires your own Supabase project; this website does not include a shared cloud account or storage service.

1. Create a project at [supabase.com](https://supabase.com).
2. Open the project's SQL Editor, paste in [`supabase-setup.sql`](supabase-setup.sql), and run it. This creates the private song tables, the six-folder limit, cover settings, and a private media bucket with per-account access rules.
3. In Supabase's API settings, copy the Project URL and the publishable key (or legacy `anon` key).
4. In Lucky Notes, select **Set up cloud sync**, enter those values, and save them. Create an account with your email and password; confirm your email if Supabase requests it.
5. On another device, open the same website, enter the same project URL and key, then sign in with the same account.

On the first sign-in, existing songs and folders saved in that browser are copied to your cloud account. Media files are limited to 50 MB each by the supplied bucket setup. Project settings and sign-in sessions are saved per browser; your password is not stored by the website.

Use the three-dot menu on a song to edit its name, folder, and cover or generate a QR link. QR links require a cloud-synced song; anyone with the link can open the media directly, and links expire after one year. QR codes are generated in your browser. Recording needs microphone permission and a secure context (HTTPS or localhost).
