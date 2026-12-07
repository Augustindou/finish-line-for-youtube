# Store listings

Everything to paste into addons.mozilla.org (AMO) and the Chrome Web Store (CWS).
Images are in this folder: `screenshots/<lang>/` (1280×800), `promo-tile-440x280-<lang>.png`,
`marquee-1400x560-<lang>.png`. They are rendered from `tools/` (see `tools/README.md`).

Upload `web-ext-artifacts/finish_line_for_youtube-<version>.zip` to both stores.

---

## Common fields

| Field | Value |
| --- | --- |
| Name | Finish Line for YouTube (comes from the manifest) |
| Category (AMO) | Photos, Music & Videos (optionally Social & Communication) |
| Platforms (AMO) | Firefox and Firefox for Android (works on www.youtube.com and m.youtube.com) |
| Category (CWS) | Productivity → Workflow & Planning (or "Well-being" if offered) |
| Language | English (default), French |
| License (AMO) | MIT License |
| Homepage / support | https://github.com/Augustindou/finish-line-for-youtube |
| Privacy policy | https://github.com/Augustindou/finish-line-for-youtube/blob/main/store/PRIVACY.md |
| Tags (AMO) | productivity, youtube, focus, time management, digital wellbeing |

---

## English

### Summary (CWS: max 132 characters, AMO: max 250)

Set an end time before you start: YouTube only shows videos that finish in time, then takes a break as long as you watched.

### Description (plain text: the Chrome Web Store shows no formatting)

Inspired by the "set an end time" idea from ClockwiseTV: decide when YouTube ends before you start.

HOW IT WORKS

• When you open YouTube, pick a duration or an end time. The two stay in sync: change one and the other follows.
• During the session, videos that would not finish before the end time are hidden, along with Shorts and live streams. Autoplay is cancelled.
• Calm mode (optional) hides comments, suggestions and live chat next to the video, so you watch what you came for.
• A small pill shows how much time is left.
• Works in Firefox on desktop and on Android.

A GENTLE, FUN ENDING

• If a video ends with only a few minutes left, the session ends there.
• If you're in the middle of a video at the end time, you get a few minutes of grace to finish it.
• Then a festive end screen: confetti, how long you watched, how many videos, and an idea for what to do next.

A REAL BREAK

• Afterwards, YouTube stays locked for as long as the session lasted. No "one more" button.

OPTIONAL LIMITS

• Opening hours ("YouTube only from 18:00 to 22:00") and a daily budget ("60 min per day").
• Limits can't be loosened during a session or a lock.

YOUR DATA STAYS WITH YOU

• A 7-day history in the toolbar popup.
• Everything is stored locally in your browser. Nothing is collected or sent anywhere.

Not affiliated with or endorsed by YouTube, Google or ClockwiseTV.

---

## Français

### Résumé (CWS : 132 caractères max., AMO : 250)

Choisis une heure de fin : YouTube ne montre que les vidéos qui finissent à temps, puis fait une pause aussi longue.

### Description (plain text: the Chrome Web Store shows no formatting)

Inspirée de l'idée « set an end time » de ClockwiseTV : décide quand YouTube s'arrête avant de commencer.

COMMENT ÇA MARCHE

• En ouvrant YouTube, choisis une durée ou une heure de fin. Les deux restent liées : change l'une, l'autre suit.
• Pendant la session, les vidéos qui ne finiraient pas à temps sont masquées, ainsi que les Shorts et les directs. L'autoplay est annulé.
• Le mode calme (optionnel) masque les commentaires, les suggestions et le chat à côté de la vidéo.
• Une petite pastille affiche le temps restant.
• Fonctionne dans Firefox sur ordinateur et sur Android.

UNE FIN DOUCE ET FESTIVE

• Si une vidéo se termine alors qu'il ne reste que quelques minutes, la session s'arrête là.
• Si tu es au milieu d'une vidéo à l'heure de fin, tu as quelques minutes de rab pour la finir.
• Ensuite, un écran de fin : confettis, temps passé, nombre de vidéos et une idée de quoi faire.

UNE VRAIE PAUSE

• YouTube reste ensuite verrouillé aussi longtemps que la session a duré. Pas de bouton « encore une ».

LIMITES OPTIONNELLES

• Plages horaires (« YouTube seulement de 18:00 à 22:00 ») et budget du jour (« 60 min par jour »).
• Les limites ne peuvent pas être assouplies pendant une session ou un verrou.

TES DONNÉES RESTENT CHEZ TOI

• Un historique sur 7 jours dans le popup de l'extension.
• Tout est stocké localement dans ton navigateur. Rien n'est collecté ni envoyé.

Extension non affiliée à YouTube, Google ou ClockwiseTV.

---

## Chrome Web Store: Privacy practices tab

**Single purpose**

> Limit time spent on YouTube: the user sets an end time, the extension hides videos that would not finish before it, ends the session at that time, and then blocks YouTube for as long as the session lasted.

**Permission justifications**

| Permission | Justification |
| --- | --- |
| `storage` | Saves the current session, the user's settings and a local 7-day history of session lengths. Nothing leaves the browser. |
| `alarms` | Wakes the extension at the session's end time and when the lock ends, to update the toolbar badge and record the session. |
| Host permissions `*://www.youtube.com/*`, `*://m.youtube.com/*` | The content script runs on YouTube (desktop and mobile site) to show the start and end screens, hide videos that would not finish before the end time, and hide comments and suggestions in calm mode. |

**Remote code**: No, I am not using remote code. All scripts are packaged in the extension.

**Data usage**: tick none of the data types. Then certify the three statements (no selling of data, no use unrelated to the single purpose, no use for creditworthiness).

---

## AMO: notes for reviewers

> No build step, no minification: the uploaded files are the source. The bundled font is Nunito (SIL Open Font License, see fonts/OFL.txt). The extension stores everything in storage.local and makes no network requests.
