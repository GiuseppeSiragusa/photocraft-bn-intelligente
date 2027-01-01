# BN Intelligente per PhotoCraft

Plug-in che converte le foto in bianco e nero dentro [PhotoCraft](https://github.com/storytold/photocraft). Scegli un profilo e i cursori si impostano sulla tua foto, in base a ombre, mezzitoni, luci, colori e dati di scatto. Poi li ritocchi come vuoi.

*English: a black-and-white plug-in for PhotoCraft. Pick a look and the sliders are set for your photo from its tones and EXIF data; then fine-tune them. The interface is in Italian. Install with the commands below.*

## Installazione

Serve [PhotoCraft](https://getartcraft.com/apps/photocraft) 0.25 o successivo. Apri il terminale e incolla una riga.

**Windows** (PowerShell)

```powershell
irm https://raw.githubusercontent.com/GiuseppeSiragusa/photocraft-bn-intelligente/main/install.ps1 | iex
```

**macOS e Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/GiuseppeSiragusa/photocraft-bn-intelligente/main/install.sh | sh
```

L'installatore trova PhotoCraft, aggiunge il filtro e crea l'icona **PhotoCraft BN**. Se manca Node.js, ne scarica una copia da nodejs.org usata solo da questo programma. Non servono permessi di amministratore. Per aggiornare, ripeti la stessa riga.

Su Windows puoi anche scaricare lo ZIP (*Code > Download ZIP*), estrarlo e fare doppio clic su `Installa.cmd`.

## Uso

1. Apri PhotoCraft dall'icona **PhotoCraft BN**: sul Desktop e nel menu Start in Windows, in *Applicazioni* della tua cartella Inizio su macOS, nel menu delle applicazioni su Linux.
2. Apri una foto a colori.
3. Menu **Filtro**, tra i plug-in: **Bianco e nero intelligente…**
4. Scegli un profilo alla voce **consiglio**: i cursori si spostano sui valori calcolati.
5. Ritocca trascinando i cursori con il mouse e premi OK.

### Miscelare con la maschera

Il filtro non tocca il livello scelto: crea **subito sopra** un livello nuovo **con la sua maschera**. Prima di aprire il filtro, clicca nel pannello Livelli quello che vuoi elaborare. Poi, per miscelare:

- clicca la miniatura della maschera e dipingi di **nero** dove vuoi togliere l'effetto, di **bianco** dove lo vuoi, di **grigio** per dosarlo;
- cambia l'opacità o il metodo di fusione del livello per dosare tutto insieme.

Con una **selezione** attiva la maschera mostra solo quella parte; puoi allargarla dipingendo di bianco. Il livello nuovo diventa quello attivo: per ripartire dalla foto, riclicca prima il suo livello.

Il livello nuovo arriva aprendo PhotoCraft dall'icona del plug-in; dall'icona normale il filtro si applica direttamente al livello.

Per un risultato modificabile anche dopo, usa le azioni **BN Intelligente** nel pannello Azioni: creano un filtro avanzato, che si riapre con un doppio clic.

| Profilo | Risultato |
|---|---|
| automatico | sceglie in base alla foto |
| ritratto classico | neri pieni, pelle a metà scala, luci nitide |
| ritratto drammatico | sfondo quasi nero, il volto emerge dalla luce |
| ritratto luminoso | sfondo chiaro e pelle luminosa |
| paesaggio | cieli e nuvole in rilievo |
| notte | atmosfera scura, attenzione al rumore |
| architettura | città ed edifici: linee nette, neri pieni e facciate luminose |

**Se i cursori non si spostano**, PhotoCraft è stato aperto dalla sua icona normale: chiudilo e usa **PhotoCraft BN**. Con l'icona normale ogni profilo cambia comunque la foto, ma con valori uguali per tutte; i cursori restano fermi e servono a correggerlo.

## Da qualsiasi icona (Windows, facoltativo)

Per avere i filtri completi comunque apri PhotoCraft, anche con un doppio clic su una foto, esegui una volta in PowerShell:

```powershell
node "$HOME\PhotoCraft Plugins\assistente\integrazione\sempre.mjs"
```

Se Windows non trova `node`, al suo posto scrivi `& "$HOME\PhotoCraft Plugins\node\node.exe"`. Poi chiudi e riapri PhotoCraft.

Vale per tutti i plug-in di questa serie. Aggiunge un piccolo assistente all'avvio di Windows e quattro variabili d'ambiente `PHOTOCRAFT_...`, con cui PhotoCraft apre un collegamento raggiungibile solo dal tuo PC (`127.0.0.1`) e protetto da una chiave. Attenzione: un programma che gira con il tuo account potrebbe leggere la chiave e comandare PhotoCraft. Per tornare indietro ripeti il comando aggiungendo `--togli`.

## Come funziona

Un plug-in di PhotoCraft non può leggere da solo l'intera foto e i metadati. L'icona avvia quindi PhotoCraft insieme a un piccolo assistente, che fa i calcoli e si chiude con lui. Il collegamento usa il [protocollo di controllo](https://github.com/storytold/photocraft/blob/main/docs/control-protocol.md) di PhotoCraft, solo su `127.0.0.1` e con una chiave nuova a ogni avvio. Le foto restano sul computer.

L'installatore modifica due voci delle preferenze di PhotoCraft (la cartella dei plug-in) e ne salva prima una copia.

I profili sono tarati sulle statistiche dei toni di foto in bianco e nero: 76 ritratti della galleria ArtPhotoLimited, 120 paesaggi, 27 notturne, 75 architetture e 146 foto di ogni genere da Pexels. Nessuna foto è inclusa.

## Casi particolari

- **PhotoCraft in una cartella insolita**: indica il programma con `PHOTOCRAFT_BIN` prima di installare.
- **Linux**: pacchetti, tarball, AppImage e Flatpak. Per l'AppImage, rendila eseguibile e tienila in `~/Applications`, `~/Downloads` o `~/.local/bin`.
- **Disinstallare**, Windows: `$env:BN_DISINSTALLA=1; irm https://raw.githubusercontent.com/GiuseppeSiragusa/photocraft-bn-intelligente/main/install.ps1 | iex`
- **Disinstallare**, macOS e Linux: `curl -fsSL https://raw.githubusercontent.com/GiuseppeSiragusa/photocraft-bn-intelligente/main/install.sh | sh -s -- --disinstalla`

## Sviluppo

```sh
npm run build            # ricompila il plug-in da plugin/filtro.wat
npm test                 # calcoli e filtro
npm run test:photocraft  # prove con PhotoCraft vero
npm run pagina           # pagina nel browser, alternativa al filtro
```

Progetto indipendente, non affiliato a PhotoCraft. Licenza [MIT](LICENSE).
