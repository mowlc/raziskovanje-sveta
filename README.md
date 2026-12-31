<h1 align="center">Moje prvo čudovito raziskovanje sveta</h1>

<p align="center">
  Spletna obnova slovenske izdaje izobraževalne igre za Windows 98.
</p>

<p align="center">
  <img src="docs/soba.png" width="32%" alt="Otroška soba s kovčkom, igračami in stenskim zemljevidom">
  <img src="docs/svet.png" width="32%" alt="Zemljevid sveta z narisanimi celinami in kompasom">
  <img src="docs/evropa.png" width="32%" alt="Raziskovanje Evrope z ladjo, letalom in lupo za kraje">
</p>

<p align="center">
  <strong>151 kartic</strong> · <strong>30 nalepk</strong> · <strong>19 potovanj</strong>
</p>

<p align="center"><a href="https://mowlc.github.io/raziskovanje-sveta/"><strong>▶ Igraj v brskalniku</strong></a></p>

Vse se začne v otroški sobi. Na steni visi zemljevid sveta, na mizi čakajo igre, v kovčku pa je potni list. Izberi celino, poišči živali in znamenitosti ter pošlji razglednico domov. Ko se vrneš v sobo, te bo čakala na oglasni deski.

## 🖥️ Lokalni zagon na računalniku

Potrebuješ **Python 3** in sodoben brskalnik. Izvirni CD ni potreben. Za prenos repozitorija uporabi Git.

```sh
git clone https://github.com/mowlc/raziskovanje-sveta.git
cd raziskovanje-sveta
python3 -m http.server 5173 --bind 127.0.0.1
```

**[Odpri igro v brskalniku](http://127.0.0.1:5173/)** in klikni uvodno sliko. Izberi svoj potni list ali ustvari novega. Vpiši ime in starost, izberi obraz in pritisni **Potrdi**.

Če imaš projekt že na računalniku, v njegovi mapi zaženi samo zadnji ukaz. Strežnik ustaviš s `Ctrl+C`.

## 📱 Igranje na tablici

Mac in tablico poveži z istim zaupanja vrednim domačim omrežjem Wi-Fi. Na Macu v mapi projekta zaženi

```sh
python3 tablica.py
```

V Safariju ali Chromu na tablici odpri prvo povezavo iz terminala in jo **shrani med zaznamke**. Ohrani tudi zadnjo poševnico. Med igro naj Mac ostane prižgan in strežnik zagnan.

<details>
<summary>Povezava, zasebnost in shranjeni napredek</summary>

- Prva povezava uporablja ime Maca s končnico `.local`. Če omrežje podpira lokalna imena, zaznamek deluje tudi po spremembi naslova IP.
- Če se stran ne odpre, poskusi drugo povezavo z naslovom IP. Če Mac za Wi-Fi uporablja drug vmesnik, podaj njegov zasebni naslov IPv4, na primer `python3 tablica.py 192.168.1.12`.
- Napredek ostane v brskalniku na napravi. Za nadaljevanje uporabi isti brskalnik, ime gostitelja in vrata. Če si prej igral prek naslova IP, uporabi isti IP. Prehod na `.local` odpre ločeno shrambo.
- Skrivni del povezave se shrani v `.tablica.key`. Git jo prezre. Za novo povezavo ustavi strežnik, preimenuj datoteko in ga znova zaženi.
- Vsakdo v omrežju s povezavo lahko prebere datoteke igre. Prenos prek HTTP je nešifriran. Uporabljaj izmišljene podatke igralca in po igranju ustavi strežnik s `Ctrl+C`.

</details>

## 🗺️ Prvo raziskovanje

**Poskusi najti zeleno želvo.** Na stenskem zemljevidu izberi sever Avstralije. Spodaj levo poišči želvo, počakaj na animacijo in na njeni kartici izberi **Album**. Ko album zapreš, se vrneš na isti zemljevid.

| Kaj želiš narediti? | Kako? |
| --- | --- |
| Obrniti se po sobi | Klikni levi ali desni rob, podrsaj ali uporabi smerne tipke. |
| Raziskati sosednje območje | Na povečanem zemljevidu klikni ob robu ali podrsaj v želeno smer. |
| Poiskati državo | Preklopi **Kraji**. Prvi klik odpre lupo, drugi pokaže imena na celotnem zemljevidu, tretji vrne risbe. Povleci okvir lupe in izberi ime države. |
| Poslati razglednico | Obrni sliko, napiši sporočilo in pritisni znamko **Pošlji v sobo**. |
| Zapreti kartico | Klikni ali se dotakni prostora zunaj zgornjega okna. |
| Zamenjati igralca | Izberi **Izhod** na vratih ali v kovčku. Napredek se shrani in odpre se izbira potnega lista. |

<details>
<summary>Nalepke, žigi in igre v sobi</summary>

### Album s slikami

Na 30 od 151 kartic je gumb **Album**. Ob prvem odprtju take kartice dobiš nalepko. Gumb te odpelje na pravo stran v enem od desetih dvostranskih poglavij.

Klikni prazen obris za namig ali zbrano nalepko za ponovitev animacije. Listaj s podrsavanjem ali puščicama na tipkovnici. Ko zbereš vse nalepke, se na naslovnici pojavi rozeta.

### Potni list

Na zemljevidu poišči ladjo ali letalo. Po vsakem končanem potovanju dobiš žig. Po vseh 19 poteh te na zadnji strani potnega lista čaka diploma.

### Igre na mizi

Za navodila klikni vlak. Pri igri **Ali se ujemata?** s klikom ustavi desno karto in zberi štiri pare. Pri **Lovu na zaklad** se izogni krokodilu in vrtincu.

</details>

## 🛠️ O obnovi

Igra je delna rekonstrukcija slovenske izdaje. Imena držav, meje in drugi podatki odražajo čas izida izvirnika. Pri obnovi so bili v pomoč tudi [izbrani prizori iz angleške izdaje 2.0](https://www.youtube.com/watch?v=alEbfTSZ7vs&t=770s).

<details>
<summary>Izvedba, preverjanje in znane razlike</summary>

| Datoteka | Vloga |
| --- | --- |
| `original-assets/` | Izvirne slike, animacije, zvoki in podatki za kazalo. |
| `media.mjs` | Dekodiranje slik RLE8, animacij ANI ter zvoka PCM in mono Microsoft ADPCM. |
| `player.mjs` | Prikaz na platnu in predvajanje zvoka prek Web Audio. |
| `catalog.mjs` | Branje slovenskega kazala `INDEX1.IND` in prizorov `MFAWE.PNG` ter priprava podatkov za `atlas.mjs`. |

Za preverjanje projekta v korenski mapi z novejšo različico Node.js zaženi

```sh
node --check app.js
node verify.mjs
```

Za igranje Node.js ni potreben.

**Znane razlike.** Uvod z angleškim vodičem manjka. Razdelitev stenskega zemljevida in nekatera območja za klik v `landmarks.mjs` so določena po slikah. Čas podelitve nalepke, prikaz rozete, hitrost preletov, izbira ciljev in nekatere povezave med prizori so ocenjeni po dostopnem gradivu.

Nekatere zvočne replike, dogodki v mirovanju in povezave v besedilu še manjkajo. Deli kazala, iger v sobi, nastavitev, tiskanja, kopiranja in razglednic so poenostavljeni. Razglednice se shranjujejo lokalno. Starega ročnega števca brez podatkov o posameznih nalepkah ni mogoče pretvoriti v zbirko.

**Objava na GitHub Pages.** Razvoj poteka na veji `main`. Ob posodobitvi veje `release` [GitHub Actions](https://github.com/mowlc/raziskovanje-sveta/actions/workflows/pages.yml) preveri kodo in podatke ter objavi datoteke za brskalnik. Ob neuspešnem preverjanju ostane objavljena zadnja uspešna različica.

</details>

---

<sub>© Ne lastim si pravic do izvirne igre in njenega gradiva. Te ostajajo pri njihovih imetnikih.</sub>
