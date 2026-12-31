# Moje prvo čudovito raziskovanje sveta

Zasebna razvojna različica spletne obnove slovenske izdaje. Igra se izvaja v brskalniku. Repozitorij vsebuje izvirno gradivo igre. Pred javno objavo je treba z DZS razjasniti pravice za distribucijo kode in gradiva.

## Lokalni zagon

Po prijavi v GitHub s svojim računom s pravico dostopa zaženite v terminalu

```sh
gh repo clone mowlc/raziskovanje-sveta
cd raziskovanje-sveta
python3 -m http.server 5173 --bind 127.0.0.1
```

Odprite [igro](http://127.0.0.1:5173/). Izvirni CD ni potreben. Slike, zvoki, animacije in podatki za kazalo so v mapi `original-assets/`. Napredek ostane v brskalniku. Za obstoječi profil uporabite isti brskalnik, naslov in vrata kot ob registraciji.

## Preizkus na tablici prek domačega omrežja

Mac in tablico poveži z istim zaupanja vrednim omrežjem Wi-Fi. V mapi projekta zaženi

```sh
python3 tablica.py
```

Na tablici v Safariju ali Chromu odpri celotno povezavo iz terminala, vključno z zadnjo poševnico. Če Mac za Wi-Fi uporablja drug vmesnik, podaj njegov zasebni naslov IPv4 kot argument, na primer `python3 tablica.py 192.168.1.12`. Med preizkusom pusti računalnik prižgan. Strežnik ustavi s Ctrl+C.

Prvo povezavo shrani med zaznamke. Na Macu uporablja ime računalnika s končnico `.local`, zato ostane enaka tudi ob spremembi naslova IP, če omrežje podpira lokalna imena. Če želiš nadaljevati igro, ki si jo začel prek naslova IP, uporabi drugo povezavo z istim IP. Brskalnik loči napredek po gostitelju in vratih.

Skrivni del povezave se ob prvem zagonu shrani v `.tablica.key`, ki jo Git prezre. Če želiš zamenjati povezavo, ustavi strežnik, preimenuj to datoteko in znova zaženi strežnik.

Vsakdo v omrežju s povezavo lahko prebere datoteke igre. Prenos uporablja HTTP brez šifriranja, zato uporabljaj le zaupanja vredno omrežje in izmišljene podatke igralca.

Po sobi, albumu in potnem listu podrsaj levo ali desno. Na zemljevidu med raziskovanjem podrsaj tudi navpično. Lupo premakneš z vlečenjem okvirja. Za večjo sliko obrni tablico ležeče.

## Preverjanje pred spremembami

V korenski mapi z nameščenim Node.js zaženite

```sh
node --check app.js
node verify.mjs
```

## Raziskovanje

- Na naslovnici kliknite sliko, vpišite ime in starost ter potrdite z Done. Po prijavi se odpre soba. Med sobami se premikate s klikom na levi ali desni rob, s potegom ali s smerno tipko.
- Na stenskem zemljevidu kliknite želeno območje. Na povečanem zemljevidu lahko klikate tudi smerokaze, napise držav, ladje in letala. S klikom ob robu se premaknete na sosednje območje. S klikom na kompas na stenskem zemljevidu se vrnete v sobo.
- Stikalo Kraji ima tri položaje. Prvi klik odpre lupo, drugi prikaže imena na celotnem zemljevidu, tretji vrne risbe. Lupo premikajte z vlečenjem okvirja. Klik na ime države odpre kartico.
- Klik mimo zgornje kartice jo zapre. Razglednico obrnite s klikom na sliko, jo izpolnite in kliknite znamko Pošlji v sobo.
- Izhod na vratih ali v kovčku shrani napredek in odpre izbiro igralca. Za novega igralca izberite Novi potni list.
- Pri igrah na mizi kliknite vlak za izvirna navodila. Pri ujemanju ustavite desno karto s klikom in zberite štiri pare. Pri Lovu na zaklad se izognite krokodilu in vrtincu.
- Za primer iz [angleškega posnetka](https://www.youtube.com/watch?v=alEbfTSZ7vs&t=770s) poiščite sever Avstralije, kliknite zeleno želvo spodaj levo in nato knjigo na njeni kartici. Zaprite album, da se vrnete na isti zemljevid.
- Kliknite risbo, počakajte na animacijo ali jo preskočite s ponovnim klikom. Na 30 od 151 kartic je natisnjen gumb Album. Ob prvem odprtju take kartice se shrani njena nalepka. Z gumbom Album na kartici skočite na ustrezno stran.
- Album ima naslovnico, vsebino in deset dvostranskih poglavij. Za namig kliknite obris, za ponovitev animacije pridobljeno nalepko. Listate lahko tudi s puščicama na tipkovnici. Poln album ima na naslovnici rozeto.
- Države in zanimivosti lahko poiščete tudi v kazalu. Vsebina, imena in meje so iz zgodovinske izdaje.
- Potovanja so dostopna v sobi, kovčku in na ustreznih zemljevidih. Po končani poti se odtisne žig. Po 19 poteh je na zadnji strani potnega lista na voljo diploma.
- Napredek uporablja isti lokalni profil kot prejšnja spletna izdaja. Starega ročnega števca brez podatkov o posameznih nalepkah ni mogoče prevesti v dejansko zbirko.

## Izvedba in preverjanje

`media.mjs` dekodira RLE8, slikovne spremembe ANI, PCM in mono Microsoft ADPCM. `player.mjs` jih predvaja na platnu in prek Web Audio. `catalog.mjs` iz slovenskega kazala INDEX1.IND in prizorov MFAWE.PNG prebere koordinate, poišče vgrajene gumbe Album in sestavi podatke za `atlas.mjs`. Zagon igre ne potrebuje Node. Za preverjanje datotek in povezav z novejšo različico Node zaženite `node verify.mjs`.

Gre za delno rekonstrukcijo. Za primerjavo so bili uporabljeni izbrani prizori iz angleške izdaje 2.0. Uvod z angleškim vodičem ni vključen. Razdelitev stenskega zemljevida in nekatera območja za klik v datoteki `landmarks.mjs` so določena po slikah. Čas podelitve nalepke, prikaz rozete, hitrost preletov, izbira ciljev in nekatere povezave med prizori so sklepani iz gradiv. Vse izvirne zvočne replike, dogodki v mirovanju in povezave v besedilu še niso vključeni. Del kazala, igre v sobi, možnosti, tiskanje, kopiranje in razglednice so poenostavljeni. Razglednice se shranjujejo lokalno.
