# Aallokko Dynamics Shaper 0.2.1 – kuorma ja äänen tarkkuus

## Automaattinen lepotila

Kumpikin tasosäätö on tässä kokeessa nollassa kaikilla kaistoilla. Kuulokekuuntelu ja spektri ovat pois. Vertailukäännös sisältää jo tämän version suodin- ja tasomuunnosoptimoinnit, mutta laskee transientit jatkuvasti. Näin erotetaan pelkän lepotilan vaikutus. Taulukossa on koko LV2-prosessorin käskymäärä yhtä stereonäyteparia kohti.

| Kaistat ja kompressio | Ennen lepotilaa | 0.2.1 | Säästö | Linux x86-64, ennen → jälkeen |
|---|---:|---:|---:|---:|
| 3, kompressio käytössä | 855 | 709 | 17,0 % | 0,495 % → 0,447 % |
| 12, kompressio käytössä | 2 945 | 2 349 | 20,2 % | 1,547 % → 1,291 % |
| 3, suhde 1:1 | 667 | 521 | 21,8 % | 0,336 % → 0,251 % |
| 12, suhde 1:1 | 2 267 | 1 670 | 26,3 % | 1,153 % → 0,783 % |

[ARM64-käskyt ja Linuxin mediaanit](results/final.csv) · [Linuxin kahdeksan mittausparia](results/idle-cpu.csv)

Dwarfin paketti ajettiin QEMUssa Cortex-A35-kohteella. Käskymäärä kuvaa tehtyä työtä. Laitteen suoritusaika, kuormitusprosentti ja XRUN-tilanne vaativat mittauksen fyysisellä Dwarfilla. Käytössä oli 48 kHz, 256 näyteparin lohkot ja kaksi peräkkäistä 4 096 näyteparin jaksoa. Ensimmäinen lämmitti tilan ja toisesta laskettiin käskyt. Lähteenä oli sama paikallinen Funky Groove -katkelma jokaisessa ajossa.

Linux-sarakkeessa on LV2:n `run()`-kutsujen CPU-aika prosentteina yhden loogisen ytimen ajasta Ryzen 5 5600U -koneella. Jokaisessa mittauksessa oli 160 lämmittelylohkoa ja 1 536 mitattua lohkoa. Ajojärjestys vaihtui pareittain. Kolmen kaistan kompressio käyttää Bass Punchin muita asetuksia. Kahdellatoista kaistalla kynnys on −36 dB ja suhde 3:1. Ilman kompressiota suhde on 1:1.

**Mitä jää käyntiin?** Kaistajako, kompressori, mittarit sekä kevyt keskitason seuranta toimivat edelleen. Iskun ja hännän tunnistus sekä niiden vahvistuslaskenta jäävät pois. Nollasta poikkeava Punch tai Sustain pitää tunnistuksen käynnissä myös silloin, kun arvo pysyy muuttumattomana. Kaistakohtainen iskukuuntelu tai jälkisoinnin kuuntelu käynnistää kyseisen tunnistimen. Vastaava All-kuuntelu käynnistää kaikki. Koko kaista ja Δ eivät vaadi tunnistusta.

Nollaan palattaessa 2,3 ms:n vahvistustasoitus saa vaimentua noin 50 ms:n ajan. Tunnistin siirtyy lepoon lohkon lopussa, kun sen kuuntelu on häipynyt. Nopeasti vaihtuvat kuuntelukomennot voivat pidentää 12 ms:n häivytystä. Uudelleen käynnistettäessä nopea ja hidas verhokäyrä alustetaan kaistan paikallisesta keskitasosta. Tämän takia kesken jälkisoinnin käynnistyvä tunnistus voi poiketa hetken jatkuvasti toimineesta tunnistimesta. Tasoihin perustuvaa kohinaporttia ei ole.

[Varhainen poistokoe](results/transients.csv) ja [sen Linux-ajo](results/cpu.csv) kuvaavat erillistä mittausversiota `noenv`, josta kaikki verhokäyrät poistettiin. Se ei tue herätystä tai iskujen kuuntelua. Jakelupaketeissa käytetään yllä mitattua lepotilaa.

## Kaikki optimoinnit yhdessä

| ARM64, käskyä stereonäyteparia kohti | 0.2.0 | 0.2.1 | Säästö |
|---|---:|---:|---:|
| Neutral, 3 kaistaa | 848 | 521 | 38,5 % |
| Kompressio, 12 kaistaa, Punch ja Sustain nollassa | 4 572 | 2 349 | 48,6 % |
| Bass Punch, 3 kaistaa | 1 284 | 889 | 30,7 % |
| Drum Focus, 4 kaistaa | 1 480 | 1 054 | 28,8 % |
| Linked, 12 kaistaa | 4 694 | 3 119 | 33,6 % |
| Linked, 12 kaistaa, In+Out | 5 102 | 3 527 | 30,9 % |
| Dual Mono, 12 kaistaa | 7 388 | 4 791 | 35,2 % |

Kun tunnistus on käytössä, sen tilan tarkistus lisäsi 12 kaistan Linked-ajossa 2,2 % käskyjä verrattuna juuri lepotilaa edeltäneeseen versioon. Näillä asetuksilla Dwarf-paketin kokonaiskäskymäärä pieneni silti noin kolmanneksen alkuperäisestä. [Kaikki 19 tapausta](results/final.csv) kattavat myös jakotaajuuden liikkeen, ohituksen, kuuntelut ja toisen kohdan samasta ääninäytteestä.

**Linux x86-64.** Kun sekä Punch (+4 dB) että Sustain (−3 dB) ja molemmat spektrit olivat käytössä, CPU-aika laski kolmella kaistalla 0,777 prosentista 0,680 prosenttiin ja kahdellatoista kaistalla 2,495 prosentista 2,031 prosenttiin yhdestä loogisesta ytimestä. Suhteelliset vähennykset olivat 12,5 ja 18,6 %. Tässä vertaillaan [julkaisupaketteja](results/comparison.csv) synteettisellä signaalilla, 48 kHz, 128 näyteparin lohkot ja 6 000 lohkoa kussakin kahdeksassa mittausparissa.

**Selainversion WebAssembly.** [Paketeista poimitut moduulit](results/wasm-release.csv) ajettiin Node 24:llä. Mittaus kattoi 3 000 lohkoa, joissa kussakin oli 128 näyteparia, ilman näytön piirtoa tai spektriä. Kahdeksan toiston mediaanit millisekunteina ovat alla. Viimeiset kaksi riviä mittaavat jatkuvaa kompressiota ilman transienttimuokkausta. CSV-tiedostossa niitä vastaavat −3 ja −12. Tunnus 24 tarkoittaa 12 kaistan Dual Monoa.

| Asetus | 0.2.0 | Ennen lepotilaa | 0.2.1 |
|---|---:|---:|---:|
| 3 kaistaa, Linked | 69,9 | 55,1 | 54,9 |
| 12 kaistaa, Linked | 233,7 | 200,8 | 192,4 |
| 12 kaistaa, Dual Mono | 318,6 | 278,7 | 300,7 |
| 3 kaistaa, Punch ja Sustain nollassa | 67,9 | 53,9 | 47,9 |
| 12 kaistaa, Punch ja Sustain nollassa | 218,7 | 184,8 | 162,8 |

Pelkkä lepotila vähensi WebAssemblyn laskenta-aikaa nolla-asetuksilla 11–12 %. Aktiivisessa Dual Mono -ajossa lopullinen koodi käytti noin 8 % enemmän aikaa kuin lepotilaa edeltävä väliversio ja 5,6 % vähemmän kuin 0.2.0. [Selaimen toistokokeet](../../TESTIT.md#kuuntelun-vaihto-ja-selaimen-alivuodot) mittaavat erikseen koko äänisäiettä.

## Mistä säästö tulee?

- Yhteinen C-koodi käyttää vakiintuneita jakosuodinten kertoimia uudelleen, tasoittaa vain liikkuvia säätöjä ja kopioi yhteisen tunnistustilan toiselle kanavalle siirryttäessä Dual Mono -tilaan. Aiemman [C- ja NEON-vertailun](../README.md) muutokset toimivat pohjana.
- Jakosuodin käsittelee vasemman ja oikean kanavan rinnakkain 64-bittisinä liukulukuina. ARM64 käyttää NEONia, Linux x86-64 SSE2:ta ja WebAssembly yhteistä C-toteutusta. Yhteiset asetukset, tunnistus ja kompressio ovat samassa [äänimoottorissa](../../src/engine.h).
- [Näytekohtaisia tasomuunnoksia](../../src/level.h) nopeutettiin kahdessa kohdassa. Kompressori muuntaa amplitudin desibeleiksi ja kanavan vahvistus muunnetaan takaisin lineaariseksi. Kertoimien, spektrin ja mittarien laskenta käyttää edelleen alkuperäisiä kirjastofunktioita. Yleistä `-ffast-math`-asetusta ei käytetä.
- ARM64 ja WebAssembly käyttävät 784 tavun vakiotaulukoita. Eksponentille erotetaan kahden potenssi ja lähin 1/32-askel, minkä jälkeen pieni jäännös arvioidaan kolmannen asteen polynomilla. Logaritmille erotetaan eksponentti ja mantissan lähin vertailupiste, jonka ympärillä käytetään neljännen asteen polynomia. Jakolasku kuudella korvattiin kertomisella. Lyhyempi käskyjono `short` teki ylimääräisen liukulukujakolaskun ja oli hitaampi WebAssembly-kokeessa.
- Linux x86-64:llä taulukot kuluttivat 12 kaistan In+Out-ajossa 10,8 % enemmän säikeen CPU-aikaa kuin alkuperäiset kirjastokutsut yhteisten C-muutosten jälkeen. SSE2 ja kirjaston `exp2f`/ `log2f` yhdessä pienensivät aikaa 7,2 %. Eri alustoille tarvittiin vain lyhyet suodinhaarat ja muunnosfunktiot. [Taulukon vertailu](results/native.csv) · [SSE2 ja kantaluku 2](results/linux.csv)

Pelkkien tasomuunnosten ARM64-kokeessa 12 kaistan Linked-ajon käskymäärä laski 3 954:stä 3 052:een eli 22,8 %. Tässä vertailussa kummassakin päässä olivat mukana yhteinen C ja NEON, ja kumpikin laski verhokäyrät jatkuvasti. [Yhteenveto](results/summary.csv) sisältää myös erilliset kokeet `gain` ja `log`, molempien pidemmät polynomit `both`, lyhyet polynomit `short` sekä valitut muunnokset `table`. [Rivikohtaiset tulokset](results/lines.csv) · [Käskyjakaumat](results/counts.csv) · [Lohkot](results/blocks.csv) · [Kokeiden äänierot](results/differences.csv) · [WebAssembly-kokeet](results/wasm.csv)

## Äänen tarkkuus

Vertailu latasi versioiden 0.2.0 ja 0.2.1 kirjastot suoraan jakelupaketeista. Kummallakin alustalla ajettiin 12 tapausta. Suurin poikkeama yksittäisessä lähtönäytteessä oli ARM64:llä 7,46 × 10⁻⁸ ja x86-64:llä 1,20 × 10⁻⁷ täydestä tasosta. Suhteellisen RMS-virheen suurimmat arvot olivat −147,08 ja −138,86 dB. Vakiintunut ohitus säilyi bittitarkkana. [Ääni, spektri ja mittarit](results/release.csv)

Erikseen verrattiin lepotilaa sitä edeltävään optimoituun ARM64-käännökseen. Ääni ja mittarit olivat kaikissa 19 käskyvertailussa tavuittain samat. Jatkuvan tunnistuksen vertailu ei mittaa herätystä kesken äänen. Siirtymiä varten [oma testi](../../tests/idle.c) tarkistaa tasaisen äänen, uuden iskun, palautumisen, katkaistun kuunteluhäivytyksen ja kaistojen paikanvaihdon. [Muut testit](../../TESTIT.md) kattavat myös MOD-paneelin ja molemmat selainversiot.

## Toistaminen

1. Käytä Aallokon projektihakemistoa, jossa on myös version 0.2.0 alkuperäinen lähdepaketti, molemmat LV2-paketit, HTML-tiedostot ja tarkistussummat. Aja `tests/check.sh` oletusasetuksilla.
2. Aja `profilointi/run.sh` valmistelemaan aiemman vertailun aineistot. [Työkalut ja kohdeympäristö](../README.md#toistaminen) on kuvattu alkuperäisessä raportissa.
3. Aja `profilointi/math/run.sh`. Käytä Node 24:ää, jossa on `process.threadCpuUsage()`. Mittausohjelmat tarvitsevat myös Linuxin `taskset`-komennon. Tulokset kirjoitetaan hakemistoon `build/arm-profile/math/`. Työhakemiston `no-idle.patch`-vertailu kohdistuu ainoastaan kopioon lähdekoodista.
4. Näytekohtaiset muunnokset voi erikseen tarkistaa komennolla `python3 profilointi/math/tables.py --release | cmp - src/level_tables.h`. Komento vertaa laskettuja vakiotaulukoita toimitettuihin arvoihin.
