# Finish Line for YouTube

*[English](README.md)*

> Ce projet est codé par [Claude](https://claude.ai) (l'IA d'Anthropic), avec Claude Code,
> à partir des idées et des retours d'Augustin.

Extension pour Firefox / Zen (ordinateur et Android) et Chrome : choisis une heure de fin avant d'ouvrir YouTube.
Seules les vidéos qui finissent à temps s'affichent, puis YouTube fait une pause aussi
longue que ce que tu as regardé.

Inspirée de la fonction « set an end time » de [ClockwiseTV](https://www.clockwisetv.com),
qui limite les vidéos affichées pour rester dans le temps autorisé, telle que présentée
par Hank Green dans [cette vidéo](https://youtu.be/oe2fTSL85jA).

L'interface suit la langue du navigateur : anglais ou français.

## Ce qu'elle fait

- **Écran de départ.** En ouvrant YouTube, un écran demande « Combien de temps pour
  YouTube ? ». On y règle soit une **durée** (en petit, en haut), soit une **heure de fin**
  (en grand, au milieu), et les deux restent liées. Le même réglage est accessible depuis
  l'icône de l'extension.
- **Pendant la session :**
  - YouTube masque les vidéos qui ne finiraient pas avant l'heure de fin, ainsi que les
    Shorts et les directs. La liste n'est re-filtrée qu'une fois par minute.
  - L'autoplay est annulé.
  - Le **mode calme** masque les commentaires et les suggestions à côté de la vidéo.
  - Une pastille affiche le temps restant.
- **Fin de session :**
  - Si une vidéo se termine alors qu'il reste moins de 3 min, la session s'arrête là.
  - Si une vidéo est en cours à l'heure de fin et qu'elle peut finir dans les 5 min de
    rab, on la laisse finir, avec un message refermable.
  - Un écran de fin festif s'affiche ensuite : confettis, temps passé, nombre de vidéos
    et une idée de quoi faire.
- **Verrou.** YouTube est ensuite verrouillé aussi longtemps que la session a duré, sans
  bouton pour relancer.
- **Plages horaires et budget du jour (optionnels).** Par exemple « YouTube seulement de
  18:00 à 22:00 » ou « 60 min par jour au maximum ». En dehors, YouTube fait une pause.
  Quand l'un des deux est réglé, « continuer sans session » disparaît.
- **Historique.** Le popup affiche le temps passé aujourd'hui et sur 7 jours, avec un
  graphique.
- **Badge.** Il affiche le temps restant en vert, puis le verrou en rouge.
- **Réglages.** Le mode calme se change à tout moment. Les autres réglages ne se
  modifient qu'en dehors d'une session, d'un verrou ou d'une pause.

## Installer

### Zen / Firefox

- **Pour tester** (disparaît au redémarrage) : ouvrir `about:debugging#/runtime/this-firefox`,
  cliquer sur « Charger un module complémentaire temporaire… » et choisir `manifest.json`.
  Après une modification, cliquer sur « Recharger », puis recharger les onglets YouTube.
- **De façon permanente** : signer l'extension en « non listé » (gratuit, sans publication) :
  ```bash
  npx web-ext sign --channel=unlisted --api-key=VOTRE_JWT_ISSUER --api-secret=VOTRE_JWT_SECRET
  ```
  Les clés se créent sur https://addons.mozilla.org/developers/addon/api/key/ . Ensuite,
  dans `about:addons`, cliquer sur la roue dentée, puis « Installer un module depuis un
  fichier… », et choisir le `.xpi` signé.

### Firefox pour Android

Fonctionne sur `m.youtube.com`, le site qu'ouvre Firefox pour Android (YouTube Music
n'est pas touché). L'installer depuis addons.mozilla.org une fois publiée. Pour essayer
une copie locale sur un téléphone branché en USB, avec le débogage USB activé :

```bash
npx web-ext run -t firefox-android --android-device=ID_DE_L_APPAREIL
```

Le popup (session, historique, réglages) est dans le menu de Firefox → Extensions.

### Chrome / Chromium / Brave

1. Ouvrir `chrome://extensions` et activer le « Mode développeur ».
2. Cliquer sur « Charger l'extension non empaquetée » et choisir ce dossier.

L'extension reste installée. Chrome signale juste deux clés propres à Firefox
(`browser_specific_settings`, `background.scripts`), ce qui est sans effet.

## Développement

```bash
npx web-ext lint
npx web-ext build --overwrite-dest
```

- Une seule base de code en Manifest V3. `common.js` définit `browser = chrome` sous Chrome.
- L'arrière-plan n'a aucun minuteur : une alarme le réveille à chaque minute et aux
  échéances.
- Les sélecteurs YouTube sont regroupés en haut de `content.js` (`ITEM`, `BADGE`) et dans
  `content.css` (Shorts, mode calme).
- La police Nunito (SIL OFL, voir `fonts/OFL.txt`) est incluse dans l'extension.
- `web-ext-config.mjs` exclut du paquet les README et le dossier `store/`.

## Publier

Tout ce qu'il faut pour les stores est dans [`store/`](store/) :

- [`store/LISTING.md`](store/LISTING.md) : nom, résumé, description en anglais et en
  français, catégories, justification des permissions et réponses à l'onglet
  « Privacy » du Chrome Web Store ;
- [`store/PRIVACY.md`](store/PRIVACY.md) : la politique de confidentialité ;
- `store/screenshots/en|fr/` : 5 captures en 1280×800, plus la tuile promo (440×280) et
  le bandeau (1400×560) ;
- `store/tools/render.sh` : régénère ces images depuis le code de l'extension.

**Firefox (addons.mozilla.org, gratuit).** Developer Hub → « Submit a New Add-on » →
« On this site », puis envoyer le zip de `web-ext-artifacts/`. Pour les mises à jour :

```bash
npx web-ext sign --channel=listed --api-key=VOTRE_JWT_ISSUER --api-secret=VOTRE_JWT_SECRET
```

**Chrome Web Store (5 $ une fois).** Developer Dashboard → « New item », envoyer le même
zip, puis remplir la fiche, les images et l'onglet « Privacy » avec `store/LISTING.md`.

## Licence

[MIT](LICENSE). Non affiliée à YouTube, Google ou ClockwiseTV ; seule l'idée de choisir
une heure de fin vient de ClockwiseTV.
