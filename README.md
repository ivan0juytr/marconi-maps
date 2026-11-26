# Marconi Maps — Open Day · Bari

Interfaccia visitatore mobile-first ispirata al linguaggio visivo delle app di navigazione: mappa isometrica 2.5D a tutto schermo, percorso fucsia, scheda dal basso, ricerca laboratorio, partenza tramite QR o piano+aula, GPS e sensori **sperimentali**.

## Avvio

Richiede Node.js 20+.

```bash
npm install
npm run dev
```

Compilazione produzione:

```bash
npm run build
npm run preview
```

## URL

- `https://tuo-progetto.vercel.app/` — **visitatore** (pagina predefinita su telefono e desktop).
- `https://tuo-progetto.vercel.app/?editor=1` — editor 2D/3D per aggiornare la mappa (non protetto da password; modifiche locali).
- `https://tuo-progetto.vercel.app/?start=qr0` — visitatore con partenza impostata dal QR `qr0`.

Per i nuovi QR: apri l'editor, aggiungi il punto di tipo `QR`, collegalo alla rete dei corridoi, selezionalo e copia l'URL generato dall'ispettore. Crea e stampa un QR che punta a quell'indirizzo. QR sulla scala di ogni piano consigliati per ricalibrare l'avanzamento.

## Pubblicazione su Vercel

1. Estrai lo ZIP e carica **il contenuto della cartella** in un repository GitHub (cartella `src/`, `public/`, `package.json`, `vite.config.ts`, `vercel.json`...).
2. Vercel → **Add New → Project** → importa il repository.
3. Preset Vite; `npm run build`; cartella di output `dist` (configurazione già inclusa).
4. Premi Deploy. Apri l'URL HTTPS sul telefono.

### IMPORTANTISSIMO: pubblicare la mappa modificata

L'editor salva le modifiche solo nel `localStorage` **del tuo browser**. Non modifica il repository né la mappa visibile sugli altri telefoni.

Per pubblicare le tue correzioni:

1. Apri `?editor=1` e aggiorna aule, QR e scale.
2. Premi **Esporta JSON (pubblica)** e scarica `marconi-mappa.json`.
3. Nel progetto, **sostituisci** `src/publishedPlan.json` con quel JSON (rinominandolo `publishedPlan.json`).
4. Salva, fai commit/push e attendi il nuovo deploy Vercel.
5. Controlla in una finestra privata o da un altro telefono: lì la nuova mappa è visibile.

Per test locali l'editor legge prima la propria copia in `localStorage`. Se non visualizzi la mappa appena pubblicata nello stesso browser, premi **Ripristina bozza** nell'editor (attenzione: elimina le modifiche locali) oppure cancella i dati di quel sito.

## Uso da visitatore

1. Apri il sito.
2. Cerca il laboratorio di destinazione. Nella bozza iniziale i nomi sono `P2 · Aula 24`, ecc.; rinominali dall'editor in base alla programmazione dell'Open Day.
3. Indica partenza con **Piano + aula** o **QR code**. Se il telefono ha aperto `?start=...`, il QR è già selezionato.
4. Premi **Avvia navigazione**.
5. Per il tracciamento sperimentale, espandi la scheda e premi **Attiva sensori**. Su iPhone concedi il permesso al movimento/orientamento; concedi la geolocalizzazione se desideri leggere l'accuratezza GPS. Servono HTTPS e un browser compatibile.
6. Quando sali dalle scale, premi **Sono arrivato al piano ...**: il rilevatore di passi non può sapere il piano corretto.
7. Se ti perdi, fermati e riparti da un altro QR o dalla scelta manuale.

## Precisione e limiti tecnici

- `navigator.geolocation.watchPosition({enableHighAccuracy:true})` legge le coordinate GPS e il raggio di **accuratezza stimata** in metri. Questa posizione **NON viene sovrapposta** alla planimetria interna: l'edificio non è ancora georeferenziato e il GPS al chiuso può essere molto impreciso. L'opzione “alta accuratezza” non garantisce metri o centimetri.
- `DeviceMotionEvent` legge l'accelerazione (se autorizzata) e un rilevatore euristico di picchi stima i **passi**.
- `DeviceOrientationEvent` legge la bussola/direzione quando disponibile. **Non** usa ancora l'orientamento per ricostruire autonomamente la traiettoria: manca la calibrazione dell'asse nord della planimetria.
- I passi spostano il puntino **lungo il percorso già calcolato**, non rappresentano una localizzazione indoor indipendente. Se la persona si allontana, il sistema NON se ne accorge. Serve calibrazione della lunghezza passo e dei pixel/metro dal pannello Calibrazione.
- La posizione del QR iniziale è nota solo in base al nodo configurato nell'editor; il punto `qr0` e il piano terra nella bozza sono segnaposto, da verificare sul posto.
- Le tre scale A/B/C e la geometria base provengono dalla trascrizione modificabile della planimetria del secondo piano. Gli altri piani e le aule vengono replicati come ipotesi; prima dell'uso pubblico verificare accessi, numerazione, porte e corridoi.
- Il routing confronta costi geometrici e un costo verticale provvisorio. **Non** sono ancora tempi o metri misurati.
- I dati dei sensori non vengono inviati a un backend nella presente implementazione. Le modifiche nell'editor sono locali al dispositivo.

**NON usare il prototipo come piano di evacuazione, indicazione di emergenza o sistema di sicurezza.** Prima di un Open Day reale, eseguire un sopralluogo, test di navigazione con persone che non conoscono la scuola e verifiche su iPhone/Android.

## File principali

- `src/Navigator.tsx` — interfaccia visitatore (scheda Apple Maps-like, destinazioni, routing, passaggio piani, tracking)
- `src/VisitorMap.tsx` — minimappa isometrica 2.5D
- `src/visitor.css` — palette e interfaccia responsive
- `src/useIndoorTracking.ts` — richieste permessi e sensori
- `src/publishedPlan.json` — modello iniziale **pubblicato** su ogni dispositivo
- `src/App.tsx` — editor e scelta vista visitatore/editor
- `src/schoolModel.ts` — generatore modello e Dijkstra

## Test raccomandato a scuola

Provare ingresso→laboratorio, laboratorio→laboratorio, scala A/B/C su ogni piano, QR alternativi, telefoni in mano/tasca, Safari iOS/Chrome Android, permessi negati, GPS debole e pause/riaperture del browser. Misurare le distanze vere. Se il dot stimato diverge, correggere tramite un QR invece di fidarsi dei passi.
