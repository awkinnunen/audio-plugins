# Aallokko Dynamics Shaper 0.2.0 – ARM64-profilointi 25.12.2026

[Version 0.2.1 toteutus ja vertailu](math/README.md) sisältävät myös uudet tasomuunnokset ja transienttitunnistuksen automaattisen lepotilan. Alla on aiempi kokeiluversioiden vertailu.

**Suositus.** Ota yhteisen C-koodin muutokset jatkokehityksen pohjaksi. Pidä myös ARM64:n stereosuodattimen NEON-versio mukana laitevertailussa. Se vähensi 12 kaistan Linked-ajossa käskymäärää vielä 6,1 % C-muutosten jälkeen. Testatuissa signaaleissa ääni ja mittarit säilyivät bittitarkasti. Ennen julkaisua tarvitaan oikean Dwarfin ajoaikavertailu samoilla syötteillä ja asetuksilla.

Kokeilu käyttää julkaistun ARM-paketin kaistakohtaista tunnistusta. Selaimen erillinen kahden nupin kokeilu ei sisälly ARM-mittaukseen. Tuotantolähteet, julkaistut paketit ja laite jäivät ennalleen.

## Mihin käskyt kuluvat?

Alkuperäinen 0.2.0, 12 kaistaa, Linked, spektri pois, 48 kHz. Vasemman ja oikean kanavan yhteinen näytepari vaati keskimäärin 4 694 ARM64-käskyä. Prosentit perustuvat suoritettuihin käskyihin. Niistä ei saa laskettua Dwarfin CPU-prosenttia tai ajoaikaa. Esimerkiksi vektorikertolaskun ja liukulukujakolaskun kustannukset voivat poiketa toisistaan.

| Laskennan osa | Osuus | Havainto |
|---|---:|---|
| Tason, vaimennuksen ja transientin seuranta | 32,7 % | Verhokäyrien pitää jatkaa seurantaa myös silloin, kun käyttäjä vaihtaa kuuntelua. |
| Desibelien ja tason muunnokset libm-kirjastossa | 25,5 % | `expf` 18,1 % ja `log10f` apufunktioineen 7,4 %. Näiden korvaaminen likiarvoilla edellyttäisi erillistä virhearviota. |
| Kaistojen summaus, ohjausten tasoitus ja muu kaistakäsittely | 22,9 % | Useita säätöjä tasoitettiin joka näytteellä myös niiden vakiinnuttua. |
| Jakosuotimet | 15,3 % | Kiinteälläkin jaolla laskettiin 11 liukulukujakoa jokaista stereonäyteparia kohti. |
| Muu käsittely, mittarit ja kirjastokutsujen välitys | 3,6 % | Sisältää porttien luvun ja tulosten kirjoituksen. |

Spektrin In+Out lisäsi noin 408 käskyä näyteparia kohti. Analyysin osuus oli Bass Punchilla 24 % ja 12 kaistalla 8 %. Spektrin nykyinen NEON-alinäytteistys vähensi Bass Punchin In+Out-ajon kokonaiskäskymäärää 2,6 % ja analyysin omaa osuutta noin 10 % verrattuna saman suotimen C-haaraan. Spektrin ollessa pois molemmat tekivät yhtä paljon työtä. Kaikkien iskujen kuuntelu lisäsi alkuperäiseen 12 kaistan Linked-ajoon noin 4 %.

## Kokeilujen tulokset

Taulukon kolme ensimmäistä lukusaraketta ilmoittavat ARM64-käskyjä stereonäyteparia kohti. C-versiossa säilyy spektrin nykyinen NEON-toteutus. Viimeinen sarake vertaa molempien muutosten yhteisvaikutusta alkuperäiseen. Muissa kuin In+Out-riveissä spektri on pois.

| Tapaus | Alkuperäinen | Yhteinen C | C ja NEON-jako | Vähennys |
|---|---:|---:|---:|---:|
| Neutral, 3 kaistaa | 848 | 734 | 685 | 19,2 % |
| Bass Punch, 3 kaistaa | 1 284 | 1 160 | 1 111 | 13,5 % |
| Bass Punch, In+Out | 1 692 | 1 568 | 1 519 | 10,2 % |
| Drum Focus, 4 kaistaa | 1 480 | 1 321 | 1 249 | 15,6 % |
| Linked, 12 kaistaa | 4 694 | 4 210 | 3 954 | 15,8 % |
| Linked, 12 kaistaa, In+Out | 5 102 | 4 618 | 4 362 | 14,5 % |
| Dual Mono, 12 kaistaa | 7 388 | 6 869 | 6 613 | 10,5 % |
| Kaikki iskut, 12 kaistaa | 4 882 | 4 386 | 4 130 | 15,4 % |
| Jakotaajuuden ja Trimin jatkuva automaatio, 12 kaistaa | 4 739 | 4 364 | 4 108 | 13,3 % |

Toinen musiikkikohta antoi vastaavat Linked-, Dual Mono- ja Bass Punch -vähennykset 15,8 %, 10,7 % ja 13,5 %. Linked-ajon raskain 256 näyteparin lohko pieneni 1 251 776 käskystä 1 060 910 käskyyn. Vakiintuneessa ohituksessa muutos oli yksi lisäkäsky lohkoa kohti.

## Muutokset ja rajaukset

1. **[Yhteinen C-muutos](opt.patch)** säilyttää jakosuotimen kertoimet, kunnes taajuus liikkuu. Tasoittuvat kaistat poistuvat työlistalta, kun seuraava arvo on sama kuin edellinen. Linkitetyn tunnistimen tila kopioidaan oikealle kanavalle vasta siirryttäessä Dual Mono -tilaan. Verhokäyrät, taajuuden liike, ajoitus ja laskentatarkkuus säilyvät. Kahdellatoista kiinteällä kaistalla plugarin omien liukulukujakolaskujen määrä putosi 79 989:stä 34 933:een 4 096 näyteparin aikana.
2. **[Yhdistetty muutos](combined.patch)** sisältää edellisen sekä erillisen ARM64-haaran, jossa jakosuodin laskee vasemman ja oikean kanavan samassa 128-bittisessä rekisterissä kahtena double-arvona. Kääntäjän valinta `-DAALLOKKO_SCALAR_SPLIT` palauttaa kannettavan jaon myös ARM:lla. Tämä tuotti saman ARM-kirjaston kuin pelkkä C-muutos. Linux x86-64:ssä molemmat tuottivat keskenään saman kirjaston. Muutostiedostot ovat vaihtoehtoja ja kumpikin soveltuu suoraan 0.2.0:n juureen komennolla `patch -p1`.
3. Ensimmäinen kokeilu tasoitti kaikkia kaistoja yhdenkin säätimen liikkuessa. Jatkuvassa automaatiossa käskymäärä kasvoi 1,1 %. Kaistakohtaisella työlistalla se väheni 7,9 % ennen NEON-lisäystä. Pelkkä kanavien järjestely vierekkäin ei saanut käytettyä GCC 6.4 -kääntäjää tuottamaan vektorilaskentaa jakosuotimeen. Sen hyöty jäi noin 0,3 %:iin suhteessa ensimmäiseen C-kokeiluun.
4. Muutokset säilyttivät alkuperäiset `expf`- ja `log10f`-kutsut. Dual Mono -tilassa ne veivät muutosten jälkeen noin 36 % kokonaiskäskyistä. Tämä on seuraava tutkittava kohde, jos laitevertailu osoittaa lisätarvetta.

## Tarkistukset

[Äänen, mittareiden ja spektrin vertailu](results/null.csv) käsitti 12 syötettä, kaksi toteutusvaihtoehtoa ja kaksi alustaa. Vertasin kutakin kokeilua saman alustan 0.2.0-versioon. Kaikki 48 vertailua täsmäsivät tavuittain. Äänieron huippu ja RMS olivat nolla. Kutakin vaihtoehtoa kohti käsiteltiin 1 390 880 stereonäyteparia alustaa kohden. Mukana olivat Funky Grooven eri kohta kuin profiloinnissa, kanavakohtaiset ärsykkeet, impulssi, hiljaisuus, pitkä häntä, ohitus, kaistamäärän ja järjestyksen vaihdot, kuuntelutilat sekä muuttuvat säädöt. Näytteenottotaajuudet olivat 44,1–96 kHz ja lohkokoot 64, 127, 128 ja 256. Myös 55 profiiliajon tuottamat äänet ja mittausarvot tarkistettiin.

Yhdistetty muutos läpäisi [ARM-testit](results/test-arm.log), [natiivitestit](results/test-native.log), [ASan- ja UBSan-testit](results/test-san.log) sekä erillisessä kopiossa [WebAssembly- ja selaintestit](results/check-html.log). Fyysistä laitetta ja kuuntelua ei testattu.

**Natiivi Linux x86-64.** Ryzen 5 5600U, GCC 15.2, 48 kHz ja 128 näyteparin lohkot. Kahdeksan vuorojärjestystä vaihtaneen mittausparin mediaani. Kukin käsitteli lämmittelyn jälkeen 6 000 lohkoa. `CLOCK_THREAD_CPUTIME_ID` mittasi vain LV2:n `run()`-kutsut. Osuudet kuvaavat yhtä loogista ydintä. Yhteinen C-muutos pudotti molemmat spektrit päällä 3 kaistan kuorman 0,770 prosentista 0,688 prosenttiin ja 12 kaistan kuorman 2,477 prosentista 2,092 prosenttiin. [Natiivimittaukset](results/native.csv)

## Toistaminen

Aja `profilointi/run.sh` Aallokon projektihakemistossa, jossa ovat myös alkuperäiset 0.2.0-paketit ja `dist/SHA256SUMS-0.2.0`. Se käyttää alkuperäisiä `dist/`-paketteja ja kirjoittaa koonnit sekä uudet mittaustulokset polkuun `build/arm-profile/`. Julkaistuja tiedostoja tai tässä hakemistossa olevia mittausrivejä ei korvata. Työkalut ovat projektin testien mukaiset. Lisäksi tarvitaan GNU patch, unzip ja QEMU-käännös, jonka `in_asm`-loki on OBJD-T-muotoa. Tarvittaessa aseta `DWARF_TOOLS`, `CC_ARM`, `QEMU` ja `SYSROOT`. Erillisen selaintarkistuksen voi toistaa muutostiedoston sisältävässä työkopiossa komennoilla `./preview/build.sh`, `node tests/check-model.cjs`, `node tests/worklet.cjs` ja `node tests/tuning.cjs`.

- QEMU AArch64 10.2.1, `-cpu cortex-a35 -R 2G -d in_asm,exec,nochain`, MOD Buildroot GCC 6.4.0, glibc 2.26, `-O3 -mcpu=cortex-a35 -ffp-contract=off -fno-math-errno`. Profiili mittaa QEMU:n suorittamien AArch64-lohkojen käskyjä LV2:n `run()`-kutsun alusta paluuseen, kirjastokutsut mukaan lukien. QEMU-isännän työt ja LV2:n alustus jäävät ulkopuolelle.
- Syöte on projektin oma paikallinen Funky Groove -näyte 48 kHz:n stereoksi muunnettuna. Ensimmäinen jakso alkaa sekunnista 1 ja toisto sekunnista 23. Molemmissa 4 096 näyteparia lämmittää tilan ja seuraavat 4 096 kattavat täyden spektrijakson. Jaksot ovat lyhyitä ja signaaliriippuvaisia. Perus- ja yhdistelmäversion Linked-ajot toistettiin myös samalla kohdalla ja käskyjäljet täsmäsivät. Tarkat ohjaukset löytyvät [testitapauksista](cases.py).
- Ohjelmakirjaston `.text`-osaa verrattiin tavuittain symboleilla rakennettuun versioon ennen lähderivien tunnistusta. Lähderivikohtainen jako on suuntaa antava kääntäjän sulauttamissa funktioissa. [Kirjastojen SHA-256](results/hashes.txt) ja [käskyjakauma lähderiveittäin](results/lines.csv).
- [Yhteenveto kaikista asetuksista](results/summary.csv), [55 ajon jakaumat](results/counts.csv) ja [880 mitattua lohkoa](results/blocks.csv). Tunnukset ovat `base` (0.2.0), `opt` (C), `combined` (C ja NEON), `cfir` (spektrin C-haara), `common` (ensimmäinen tasoituskokeilu) ja `pair` (vierekkäisten kanavien kääntäjäkoe). `solo` tarkoittaa kaistan iskujen kuulokekuuntelua.
