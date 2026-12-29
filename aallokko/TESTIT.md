# Aallokko Dynamics Shaper 0.3.3 · testit 28.12.2026

Kaikki 249 porttia ja esiasetukset säilyivät. Dwarf-paketti on sama kuin aiemmassa laitekoonnissa. ARMv7- ja ARM64-paketit testattiin QEMUssa, mukaan lukien suodatuksen ja näyttösäikeen tarkistukset. Molempien Linux-formaattien natiivieditorit avautuivat REAPERissa, ja tallennetut Sensitivity- ja Length-arvot palautuivat. Molempien selainversioiden Guard-testeissä tarkistettiin toisto ja pysäytyskuva. WebAssemblyn vektori- ja skalaariversioiden ääntä ja spektrejä verrattiin [äänisäikeen testissä](tests/worklet.cjs).

# Aallokko Dynamics Shaper 0.3.2 · testit 26.12.2026

## Guard 0 dBFS

[Brave-testi](tests/guard.cjs) tarkisti molemmat selainversiot. Pelkkä Thresholdin nosto −30 dBFS:stä nollaan aktivoi Guardin. Oikean kanavan +4,6 dBFS:n huippu näkyi Peak-muistissa myös Monitor nollassa ja spektri sammutettuna. Guardin pystyi ohittamaan ja palauttamaan toiston aikana. [AudioWorklet-testi](tests/worklet.cjs) varmisti ensimmäisen ja viimeisen näytteen rajoituksen, stereolinkityksen sekä lähtöspektrin ja mittarien oikeat mittauskohdat. Drum Focusin oletuksilla koko Funky Groove tuotti samat 2 359 519 näyteparia kuin ilman limitteriä. Trim-arvolla +12 dB Peak oli +9,42 dBFS ja lähtöhuippu 0,00 dBFS.

**MOD Dwarf 1.13.5.3315, LV2 8.0.** [Isäntätesti](tests/guard-lv2.c) ajettiin asennetusta kirjastosta laitteella ilman JACK-liitäntää. Näytetaajuuksilla 44,1, 48 ja 96 kHz Peak oli +6,0206 dBFS ja Out 0,0000 dBFS. Yhden kilohertsin lähtöspektri vaimeni 6,00 dB. Varmistettiin myös 100 ms:n palautuminen, merkkivalo, huippumuistin nollaus, Guardin ohitus ja koko plugarin ohitus. Testi ajettiin lisäksi QEMUssa ja työasemalla ASan- ja UBSan-tarkistuksin. Laitteelta luetut viisi paneelitiedostoa täsmäsivät pakettiin ja [MOD-paneelitesti](tests/gui.cjs) meni läpi laitteen JavaScriptillä.

[Kuormituskoe](tests/dwarf-bench.c) mittasi kuuden ajon mediaanin yhden ytimen CPU-ajasta 48 kHz:n taajuudella, 256 näytteen lohkoilla ja samalla Funky Groove -katkelmalla. Mittaus koskee plugarin omaa ajoa ilman JACK-liitäntää.

| Asetus | Guard pois | Guard päällä |
|---|---:|---:|
| Käytössä olevan laudan kolme kaistaa | 4,69 % | 4,77 % |
| Drum Focus, spektri pois | 7,58 % | 7,65 % |
| Drum Focus, Trim +12 dB, spektri pois | 7,63 % | 7,84 % |
| Drum Focus, In + Out | 11,91 % | 12,02 % |

## Julkaisupaketit 0.3.2

**Linux.** REAPER 7.86 avasi sekä LV2- että VST3-editorin ja palautti tallennetuista projekteista keskikaistan Sensitivity-arvon 83 % ja Length-arvon 31 %. Version 0.3.1 kahden sekunnin testiprojektit tuottivat päivityksen jälkeen samat 24-bittiset näytteet. Toisessa kokeessa reunakaistojen Makeup oli +18 dB, keskikaistan −6 dB ja Trim +12 dB. LV2- ja VST3-renderöinnit täsmäsivät näytteittäin sekä Guard päällä että pois.

**MOD.** [Guard-testi](tests/guard-lv2.c) tarkisti jokaisen laitepaketin QEMUssa näytetaajuuksilla 44,1, 48 ja 96 kHz. Dwarf-paketti vastasi tavulleen aiemmin fyysisessä laitteessa testattua pakettia. Duon ja Duo X:n testit tehtiin emulaattorissa.

**Yhteensopivuus.** LV2 8.0 säilyttää version 0.3.1 kaikki 247 portti-indeksiä ja oletusarvoa. Kunkin Makeup-säätimen alaraja on nyt −30 dB. Valinnaiset portit ovat Guard (247) ja Guard active (248). VST3 säilyttää 201 vanhaa säädintä ja lisää 12 vaimennuskytkintä sekä Guardin. [Linuxin paneelitesti](tests/editor.cpp) tarkistaa myös niiden järjestyksen.

**Paneeli.** [Selain](tests/check.cjs) ja [MOD](tests/gui.cjs) tarkistettiin Bravessa. Yhtenäisen viivan alaraja on −60 dBFS, katkoviivan yläraja +30 dB. Rajojen välissä on 32 pikseliä peruskoossa. Makeupin nollataso on puolivälissä sen omaa liikealuetta. Alarivin Trim on halkaisijaltaan 24 pikseliä. Testit kattavat viivat ja kahvat, arvojen syötön, kaistojen vaihdon, oikealta vasemmalle kasvavan GR-palkin, transienttimittarin molemmat suunnat ja kahdeksan ikkunakokoa. [Linuxin paneelitesti](tests/editor.cpp) tarkistaa myös kummankin formaatin käyttämän editorin hiirialueet ja VST3:n vaimennuskytkimet. [Linuxin näkymä](tests/results/0.3.2/linux.png).

**Ääni.** [Isäntätesti](tests/host.c) tarkisti molempien kanavien vahvistuksen −30…+30 dB kuuden desibelin välein suhteella 1:1. GR pysyi nollassa. [Raitatestissä](tests/track.py) Funky Grooven huippu oli Drum Focusilla −1,08 dBFS. Dwarfin ARM64-version ja Linuxin suurin näyte-ero ensimmäisellä kahdella sekunnilla oli 1,79 × 10⁻⁷. Drum Focusin huippu jäi Guardin rajan alle.

## Aallokko Dynamics Shaper 0.3.1 · testit 25.12.2026

**Drum Focus** käyttää jokaisella kaistalla omia Punch-, Sustain-, Sensitivity- ja Length-arvoja. Funky Groove -näytteen huippu oli samoilla kaista-asetuksilla ja Trim-arvolla +2,8 dB ensin +0,22 dBFS. Neljä näytettä ylitti täyden tason. Trim-arvolla +1,5 dB huippu oli −1,08 dBFS. Kun myös vertailuversion 0.3.0 Trim oli +1,5 dB, Linuxin LV2-lähtö oli näytetarkasti sama. Koko testissä oli 2 359 424 stereonäyteparia, 48 kHz ja 128 näyteparia lohkossa. [Raitatesti](tests/track.py) mittaa näytehuipun.

**Yhteensopivuus.** LV2 6.2 säilyttää version 0.3.0 kaikki 247 porttia. Kolmen kaistan neljän säätimen ja lähtötason oletukset muuttuivat. Muut viisi esiasetusta säilyttivät arvonsa. Ilman tunnistusportteja toimiva isäntä saa edelleen alkuperäisen 50 % / 50 % -tunnistuksen. REAPER 7.86 palautti LV2- ja VST3-projektien keskikaistan 83 % / 31 % -säädöt. Versiolla 0.3.0 tallennetut testiprojektit tuottivat päivityksen jälkeen samat 24-bittiset näytteet.

**MOD.** Dwarf-, Duo X- ja Duo-pakettien äänitestit ajettiin QEMUssa. Ensimmäisen kahden sekunnin aikana Dwarfin ja Linuxin testiversioiden suurin näyte-ero oli 1,79 × 10⁻⁷. Fyysisellä laitteella ei tehty kuuntelu- tai kuormitustestiä.

## Aallokko Dynamics Shaper 0.3.0 · testit 25.12.2026

**Drum Focus** vastasi selaimen 0.2.4-asetuksia kaikilla kolmella kaistalla. Verrattaessa samoilla asetuksilla Linuxin LV2-versioiden lähtöjä koko Funky Groove -näytteellä suurin erotus oli 0. Mittauksessa oli 2 359 424 stereonäyteparia, näytetaajuus 48 kHz ja huippu −0,49 dBFS. Vertailussa tarkistettiin myös aiempien viiden esiasetuksen arvot. Nelikaistaisen esiasetuksen tunniste säilyi ja nimi vaihtui muotoon Transient Only.

**Tunnistus.** Molemmat uudet säätimet vaikuttivat lähtöön toisistaan riippumatta. WebAssembly-vertailussa 50 % / 50 % vastasi 0.2.4:n tunnistusta näytetarkasti 1, 3 ja 12 kaistalla kaikissa stereotiloissa ja kuulokekuunteluissa. [Askeltestissä](tests/tuning.cjs) Length 0, 50 ja 100 % antoivat iskuosuuden puolittumisajoiksi 29,3, 93,0 ja 343,2 ms yhden kaistan testisignaalilla. Ajat riippuvat taajuuskaistasta ja materiaalista.

**Yhteensopivuus.** LV2 6.0 sisältää 247 porttia, joista 201 on ohjaustuloja. 223 aiempaa indeksiä säilyi. 24 valinnaista tuloa saivat oletusarvon 50 %. [Isäntätesti](tests/host.c) tarkisti myös kytkemättömät tulot ja ensimmäisenä olevan paikan 12. Dwarf-, Duo X- ja Duo-paketit testattiin QEMUssa. Tämän version CPU-kuormaa ei mitattu fyysisellä laitteella.

**Linux.** REAPER 7.86 avasi kummankin editorin ja palautti projektista kaistan 2 asetukset Sensitivity 83 % ja Length 31 %. Versiolla 0.2.4 tallennetut LV2- ja VST3-testiprojektit tuottivat samat 24-bittiset ääninäytteet myös 0.3.0:lla. [Natiivieditorin testi](tests/editor.cpp) tarkisti säätimet, jaon, palautuksen, kuuntelun ja presetit. Molempien selainversioiden testit kattoivat kahdeksan ikkunakokoa, MOD-paneelin testi myös ulkoisen ohjauksen ja rinnakkaiset instanssit.

## Aallokko Dynamics Shaper 0.2.4 · testit 25.12.2026

LV2 4.0 säilyttää version 0.2.3 kaikki 223 porttia ja 177 ohjaustuloa. [Tilatesti](tests/idle.c) tarkisti kaistan ohituksen, asetusten muutokset, keskeytyvät häivytykset, uudelleenkäynnistyksen sekä iskujen kuuntelun kaikissa kolmessa stereotilassa kompressorilla, ekspanderilla ja gatella. Näytetaajuudet olivat 44,1, 48 ja 96 kHz. Linuxissa ajettiin myös ASan- ja UBSan-testit. LV2-isäntätesti läpäistiin Dwarf-, Duo X- ja Duo-paketeilla QEMUssa. REAPER 7.86 avasi Linuxin LV2- ja VST3-versiot ja palautti asetuksen projektin avauksessa. MOD-editori sekä kummatkin selainversiot testattiin työasemalla.

Kolmannen kaistan ollessa OFF, Ratio 20:1 ja Threshold −60 dB Dwarfin ARM64-version käskymäärä stereonäyteparia kohti pieneni 746,63 → 646,89 neljän siniaallon testillä (−13,4 %) ja 538,38 → 499,40 hiljaisuudessa (−7,2 %). Kaksi muuta kaistaa kompressoivat. 48 kHz, 256 näyteparia lohkossa, 16 lämmittelylohkoa ja 16 mitattua lohkoa. Ääni vastasi versiota 0.2.3 näytetarkasti kaikissa viidessä vertailussa. Mittaus koskee Aallokon käskymäärää ARM-emulaatiossa. Fyysisen Dwarfin aiemmat CPU-mittaukset koskevat vanhempia versioita.

## Aallokko Dynamics Shaper 0.2.3 · aiemmat testit 25.12.2026

Kaikki 199 aiempaa LV2-porttia ja VST3:n 153 ohjauksen järjestys säilyivät. LV2-versio on 3.0 ja uusia valinnaisia portteja on 24. [Testiohjelma](tests/host.c) tarkisti sekä Linuxissa että ARM64-QEMUssa 44,1, 48 ja 96 kHz:n taajuuksilla ekspanderin vaimennuksen suhteella 1:2, Range-rajan, gaten hystereesin ja pitoajan, stereolinkityksen, Dual Monon, paluun 1:1-asentoon sekä puuttuvat uudet portit. Isäntäkoneella testit läpäisivät myös ASan- ja UBSan-tarkistukset.

Vertailuversio 0.2.1 ja uusi versio 0.2.3 tuottivat samalla kolmikaista-asetuksella täsmälleen samat 40 960 stereonäyteparia alustakohtaisessa vertailussa Linuxissa ja ARM64-QEMUssa. Tämän kokeen kolmannen kaistan Ratio oli 1:1 ja Makeup noin +7,67 dB. Mittaus koskee tätä testisignaalia ja asetusta.

[REAPERin porttinäkymä](tests/results/0.2.3/native-gate.png) testattiin Linuxin LV2- ja VST3-paketeilla. MOD-paneelin isäntätestissä automatisoitiin myös Ratio, Expand ja Range. Selainversiossa testattiin suhdelukujen syöttö, tilanvaihdot ja kaistakohtainen Range.

## Aallokko Dynamics Shaper 0.2.2 · aiemmat testit 25.12.2026

## Kompressorin lepotila

Kun Ratio on 1:1, kompressori ohittaa kynnys- ja polvilaskennan. Kesken vaimennuksen tehty muutos palauttaa vaimennuksen nollaan 6 ms:n aikavakiolla. Sen jälkeen myös vaimennuksen tasoitus ja GR-mittaus jäävät pois. Vakaalla Makeup-arvolla ei tarvita näytekohtaisia tasomuunnoksia, kun myös transienttimuokkaus on levossa.

[Tilatestit](tests/idle.c) läpäisivät Classic-, Linked- ja Dual Mono -tilat 44,1, 48 ja 96 kHz:llä Linuxissa ja ARM64-QEMUssa. Mukana olivat kaistojen järjestyksen muutos, vaimennus vain oikealla kanavalla, paluu keskeneräisestä häivytyksestä, Make-upin säätö ja kaistan ohitus. Testi ajettiin myös ASan- ja UBSan-tarkistuksilla. LV2-versio nousi 1.2:sta 1.4:ään. Kaikki 199 porttia ja Dwarfin tallennetun laudan kytkentämahdollisuudet säilyivät.

| Testi, Punch ja Sustain nollassa | ARM64-käskyt / stereonäytepari, 0.2.1 → 0.2.2 | Linuxin CPU, 0.2.1 → 0.2.2 |
|---|---:|---:|
| 3 kaistaa, 1:1 | 521 → 422 | 0,253 % → 0,200 % |
| 3 kaistaa, 1:1 ja Makeup +6 dB | 635 → 422 | 0,330 % → 0,197 % |
| 12 kaistaa, 1:1 | 1 670 → 1 282 | 0,785 % → 0,591 % |
| 12 kaistaa, 1:1 ja Makeup +6 dB | 2 126 → 1 282 | 1,042 % → 0,593 % |
| 3 kaistaa, kompressio käytössä | 709 → 712 | 0,453 % → 0,436 % |
| 12 kaistaa, kompressio käytössä | 2 349 → 2 380 | 1,275 % → 1,199 % |

Käytössä olivat julkaisuarkistoista puretut kirjastot, 48 kHz, 256 näyteparin lohkot ja sama 8 192 stereonäyteparin Funky Groove -katkelma. [ARM64-laskenta](profilointi/trace.sh) kattoi 16 lämmittelylohkon jälkeiset 16 lohkoa. Kymmenen staattisen testitapauksen äänet ja mittausarvot täsmäsivät tavuittain aiempaan versioon. Aktiivisella kompressorilla ARM64-käskymäärä kasvoi tapauksesta riippuen 0,4–3,3 %. Näistä tuloksista ei voi päätellä Dwarfin todellista CPU-kuormaa tai XRUN-määrää.

[Linuxin mittaus](profilointi/math/cost.c) vertasi versioita kahdeksan kertaa vuorottelevassa järjestyksessä samalla loogisella ytimellä. Kunkin ajon alussa oli 160 lämmittelylohkoa ja sen jälkeen 1 536 mitattavaa lohkoa. Taulukossa on säikeen CPU-ajan mediaani prosentteina yhden ytimen ajasta. [Koonti](tests/results/0.2.2/ratio.csv) · [Mittausparit](tests/results/0.2.2/paired.csv)

[Selainpaneeli](tests/results/0.2.2/Ratio-idle.png) ja MOD-paneeli testattiin myös isännän lähettämillä muutoksilla ja kaistanvaihdoilla. [REAPER 7.86](tests/results/0.2.2/REAPER-unity.png) avasi kummankin Linux-editorin erillisessä testi-istunnossa. Toisella kaistalla oli Ratio 1:1, Makeup +6 dB sekä aktiiviset transienttisäädöt. Punch palautui tallennetusta projektista. 24-bittisten renderöintien suurin ero oli yksi kvantisointiaskel.

# Aallokko Dynamics Shaper 0.2.1 · aiemmat testit 25.12.2026

Testiympäristönä oli Linux x86-64. Dwarfin Cortex-A35-versio suoritettiin AArch64-QEMUssa kohteen sysrootilla. Testiohjelma latasi molemmat LV2-kirjastot puretuista jakelupaketeista.

| Tarkistus | Tulos |
| --- | --- |
| LV2- ja MOD-tunnistus | Oma URI ja 199 porttia. Vertailu versioon 0.2.0 vahvisti kaikkien porttien säilyneen ennallaan. LV2-versio on 1.2. Kaksi tuloa, kaksi lähtöä, 39 seurattua mittausarvoa, viisi esiasetusta. Dwarf-arkisto läpäisi SDK-pakettitarkistuksen. |
| Neutraali signaali | Kaistamäärät 1–12, 44,1, 48, 88,2 ja 96 kHz. Vaihtelevat 0–513 näytteen lohkot. Suurin poikkeama tulosta 1,49 × 10⁻⁷ täydestä tasosta. LV2:n ilmoittama viive 0 näytettä. |
| Prosessointi | Stereo- ja Dual Mono -kompressio, ohitus, Bass Mono, iskujen vahvistus ja häntien vaimennus, Peak-nollaus, paikka 12 ja Solo läpäisivät signaalitestit. |
| Kuuntelu | Käsitelty kaista, kaistan iskut ja jälkisointi, koko miksauksen iskut ja jälkisointi sekä erotus. Kaistan ja koko miksauksen osien summavirhe enintään 8,0 × 10⁻⁸. Erotus vastasi laskettua lähtöä miinus tulo. Neutraali yhden kaistan erotus oli nolla. Nopeiden kuunteluvaihtojen suurin askel tasaisella testitulolla oli 0,001303. |
| Spektri | Vastavaiheinen 1 kHz stereosignaali näkyi analyysissä. Näyttöpyyntö tuotti 28 kehystä ja vanheni. Sama tulos äänelle spektrin kanssa ja ilman. |
| Virhetilanteet | Puuttuvat liitännät, epänumeeriset arvot, nopea kaistajako ja samat tulo- ja lähtöpuskurit testattiin. Natiivikäännös läpäisi ASan- ja UBSan-ajot. |
| MOD-käyttöliittymä | Paikallinen MOD UI, kaksi instanssia ja paketista skannatut metatiedot. Ohjauspaikkojen säilyminen, esiasetukset, kaistat, stereoliittimet, ohitus, Peak, suurennus, kuuntelupainikkeet ja ulkoisten ohjausten palaute toimivat. |
| Selainversio | Playwright ja Brave ilman kuunteluääntä. Kahdeksan ikkunakokoa, mittauskuva, äänentoisto, oma tiedosto, molemmat esimerkit, säädöt, kaistamäärät ja suurennus. WebAssembly-version neutraalin signaalin suurin ero oli 1,79 × 10⁻⁷. |

## Fyysinen MOD Dwarf ja Linuxin työpöytäversiot

Käytössä oli MOD Dwarf, Cortex-A35, 1,2 GHz, 48 kHz ja 256 näyteparin lohkot. SDK-asennuksen jälkeen kaikki 13 tiedostoa täsmäsivät pakettiin. Laitteessa ajettu [toimintatesti](tests/results/0.2.1/dwarf-dsp.log) kattoi mm. 1–12 kaistaa, neljä näytteenottotaajuutta, kuuntelutilat, ohituksen ja spektrin.

Alla on LV2:n `run()`-kutsujen mediaanikuorma prosentteina yhden ytimen ajasta. Keskimmäisessä versiossa oli jo optimoidut suotimet, NEON ja tasomuunnokset. Se laski transientit myös nolla-asennoissa. Kukin sarake perustuu kuuteen ajoon tapausta kohti. [Mittausohjelma](tests/dwarf-bench.c) ajoi joka kierroksella kaikki kolme kirjastoa vaihtuvassa järjestyksessä JACKin ulkopuolella. Kussakin ajossa oli 96 lämmittelylohkoa ja 512 mitattua lohkoa. Syötteenä toistui sama 8 192 stereonäyteparin jakso Funky Groove -näytteestä.

| Asetus | 0.2.0 | Ennen lepotilaa | 0.2.1 |
|---|---:|---:|---:|
| 3 kaistaa, Classic, laudan kompressio | 9,40 % | 7,26 % | 5,89 % |
| 3 kaistaa, suhde 1:1 ja transientit nollassa | 6,61 % | 5,03 % | 3,69 % |
| 3 kaistaa, Bass Punch ilman transientteja | 9,21 % | 7,14 % | 5,88 % |
| 3 kaistaa, Bass Punch | 9,40 % | 7,41 % | 7,46 % |
| 12 kaistaa, suhde 1:1 ja transientit nollassa | 23,43 % | 17,35 % | 11,58 % |
| 12 kaistaa, kompressio ilman transientteja | 30,07 % | 22,81 % | 17,32 % |
| 12 kaistaa, Linked ja transientit | 33,02 % | 25,26 % | 25,72 % |
| 12 kaistaa, Linked, transientit ja In+Out-spektri | 38,64 % | 30,62 % | 31,06 % |
| 12 kaistaa, kaikkien iskujen kuuntelu | 33,03 % | 25,80 % | 25,69 % |
| 12 kaistaa, Dual Mono ja transientit | 49,40 % | 39,74 % | 39,56 % |
| Vakiintunut ohitus | 0,07 % | 0,07 % | 0,07 % |

[Kaikki 198 mittausta](tests/results/0.2.1/dwarf.csv) sisältävät sarakkeessa `variant` arvot 0, 1 ja 2 taulukon vasemmalta oikealle. Suurin 0.2.1:n yksittäisen lohkon CPU-aika oli 2,486 ms. Lohkon kesto on 5,333 ms. Säikeen CPU-aika ei sisällä odotuksia tai laudan muiden efektien työtä. Kokonaisen laudan XRUN-riski vaatii erillisen mittauksen.

Linux x86-64 -koneella REAPER 7.86 avasi sekä LV2- että VST3-editorin ja palautti toisen kaistan Punch-arvon tallennetusta projektista. Kahden sekunnin 48 kHz:n stereorenderöinneissä suurin ero oli yksi 24-bittinen askel.

## Lepotila ja tasomuunnokset versiossa 0.2.1

`tests/idle.c` tarkisti ARM64- ja x86-64-käännökset taajuuksilla 44,1, 48 ja 96 kHz kaikissa kolmessa stereotilassa. Lepotilassa nopea ja hidas verhokäyrä sekä iskun ja vahvistuksen seuranta pysyivät lähtöarvoissaan. Tasainen 0,25:n tulotaso pysyi samana, kun molemmat tasosäädöt nostettiin +24 dB:iin. Hiljaisuudesta alkava isku aktivoi Punchin. Nollaan palattaessa vahvistus ehti vaimentua kokonaan ennen tilan tyhjennystä. Tarkistukset kattoivat myös uuden säädön kesken palautumisen, kuuntelujen häivytykset, paikan 12 ja kaistojen uudelleenjärjestelyn.

MOD-paneelin ja selainversioiden kokeet tarkistivat harmaan IDLE-tilan, säätimien toiminnan ja paluun normaaliin väritykseen. Iskujen ja jälkisoinnin kuuntelu käynnistivät tunnistuksen. Kaistan tai erotussignaalin kuuntelu jätti nollaan asetetut säätimet harmaiksi. Kokeiluversiossa Length-arvon tallennus onnistui lepotilassa.

`tests/levels.c` tarkisti yli 504 000 muunnosta kussakin kolmessa ajossa. Suurin poikkeama kirjaston desibelimuunnoksesta oli 0,000031 dB. Vahvistussuhteen suurin suhteellinen virhe oli ARM64-taulukolla 1,20 × 10⁻⁷ ja x86-64:n kantaluvun 2 muunnoksella 3,43 × 10⁻⁶. [Suorituskyky ja pakettien äänivertailu](profilointi/math/README.md) sisältää mittausasetukset ja tulokset.

### Kuuntelun vaihto ja selaimen alivuodot

Kun kuuntelukohdetta vaihdettiin 64 näytteen välein taajuudella 48 kHz, edellisen kuuntelun paino oli vielä 0,2655 noin 50 ms:n kohdalla. Pelkkä ajastin katkaisi tällöin iskuosuuden kesken häivytyksen. Lopullinen versio pitää tunnistimen käynnissä, kunnes sen osuus on poistunut kuuntelusta. Kaikissa neljässä iskujen ja jälkisoinnin kuuntelutilassa peräkkäisten näytteiden suurin muutos jäi 0,001:n alapuolelle testin loppuhäivytyksessä.

Molemmilla HTML-tiedostoilla ajettiin mykistetyssä Bravessa neljä kahdeksan sekunnin mittausta. Kaistoja oli 3 ja 12. Kummassakin tapauksessa ensin käytettiin Bass Punchin säätöjä ja sitten nollattiin kaikkien kaistojen Punch ja Sustain. Kompressio ja In+Out-spektri jäivät käyttöön. Selaimen ilmoittamia uusia alivuotoja oli yhteensä **0**. Äänisäikeen kuorma vaihteli välillä 1,75–4,75 % yhdestä loogisesta ytimestä. Eri kappalekohdat ja muut samanaikaiset testit vaikuttivat lukuihin. Lepotilan hyöty mitattiin erikseen samoilla näytteillä.

[Mittausrivit](tests/results/0.2.1/idle-browser.jsonl) · [Kuva harmaista säätimistä](tests/results/0.2.1/Detector-idle.png). Toista koe komennolla `IDLE=1 TIME_MS=8000 node tests/profile.cjs dist/*0.2.1*.html`.

## Ratinan selvitys ja kuormitus aikaisemmissa versioissa 0.1.0 ja 0.2.0

Mittaukset tehtiin AMD Ryzen 5 5600U -koneella, jossa on 12 loogista ydintä. Perusversion kuormitus mitattiin ennen kokeiluversion lisäämistä ja kokeilun kuormitus valmiilla sivulla. Selaimena oli Brave Linuxissa. `tests/profile.cjs` avasi erillisen mykistetyn testiselaimen, jonka äänikonteksti toimi 48 kHz:n taajuudella. Aloitusasetuksena oli Bass Punch ja lähteenä Funky Groove. Käytössä oli 1140 × 800 pikselin ikkuna ja 1,5 sekunnin tasaantumisaika ennen kutakin mittausta.

CPU-osuuksissa 100 % vastaa yhden loogisen ytimen koko aikaa. Selain yhteensä sisältää äänisäikeen, piirtämisen ja muut testiselaimen prosessit. Luvut ovat Linuxin `/proc`-laskureista. Alivuodot ovat selaimen äänikontekstin `underrunEvents`-laskurin muutoksia kunkin jakson aikana.

| Versio | Kaistat | Spektri | Jakso | Äänisäie | Selain yhteensä | Alivuodot |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| 0.1.0 | 3 | In+Out | 5 s | 86,61 % | 221,99 % | 43 |
| 0.1.0 | 3 | Off | 5 s | 86,56 % | 234,76 % | 104 |
| 0.1.0 | 12 | In+Out | 5 s | 91,03 % | 223,99 % | 133 |
| 0.1.0, vain mittariviestin kopiointi korjattu | 3 | In+Out | 8 s | 5,24 % | 117,38 % | 0 |
| 0.2.0 | 3 | In+Out | 20 s | 2,50 % | 47,08 % | 0 |
| 0.2.0 | 3 | Off | 20 s | 2,55 % | 33,97 % | 0 |
| 0.2.0 | 12 | In+Out | 20 s | 4,90 % | 48,53 % | 0 |
| Tunnistuskokeilu | 3 | In+Out | 20 s | 2,40 % | 48,48 % | 0 |
| Tunnistuskokeilu | 3 | Off | 20 s | 2,45 % | 35,17 % | 0 |
| Tunnistuskokeilu | 12 | In+Out | 20 s | 5,40 % | 52,03 % | 0 |

**Todennäköisin syy selaimen katkoihin oli äänisäikeen tekemä muistikopiointi.** Versiossa 0.1.0 mittariviesti viittasi 522 liukuluvun näkymään WebAssembly-muistissa. Viestin mukana kopioitui koko 17 694 720 tavun taustapuskuri noin 47 kertaa sekunnissa, laskennallisesti noin 829 Mt/s. Kolmen kaistan ensimmäisessä testissä selaimen ilmoittama alivuotoaika kasvoi noin 459 ms viidessä sekunnissa. Erillisessä kontrollissa ainoa muutos oli `proc.frame.slice()` alkuperäisen `proc.frame`-viestin tilalle. Alivuodot jäivät silloin pois alkuperäiselläkin toistopuskurilla ja Release-asetuksilla.

Versio 0.2.0 kierrättää kolmea 18 480 tavun siirtopuskuria äänisäikeen ja spektrianalyysin säikeen välillä. Käyttöliittymä saa kerrallaan 2 092 tavua mittausdataa. Näytön pysähtymistä simuloivassa testissä ääni pysyi samana kuin synkronisessa laskennassa. Selain käyttää toistoon tarkoitettua puskuria. Selaimen ilmoittama perusviive kasvoi tässä ympäristössä noin 10,7 millisekunnista 21,3 millisekuntiin. LV2:n lisäviive pysyi nollassa.

Aiemman version toiston aikana tarkkaillut PipeWire-virhelaskurit pysyivät nollassa. Näistä tuloksista ei voi varmistaa äänilaitteen XRUN-virhettä tai jokaisen kuullun napsahduksen alkuperää. Kompressorin hitaan palautumisen pieni pyöristysaskel korjattiin käyttämällä vaimennukselle kaksinkertaista tarkkuutta. Release-ajat säilyivät. Myös selaimen käynnistyksiä, pysäytyksiä ja silmukan saumaa pehmennettiin.

**Linux LV2.** Koekäyttö tehtiin natiivikirjastolla 48 kHz:n taajuudella 128 näytteen lohkoissa. Jokaisessa testissä mitattiin 6 000 lohkon eli 16 äänisekunnin käsittelyyn kulunut säikeen CPU-aika. Mittaus kattoi LV2:n `run()`-kutsut. Molemmilla spektreillä tulos oli kolmella kaistalla 0,76 % ja kahdellatoista 2,45 % yhdestä loogisesta ytimestä. Kaikkien iskujen kuuntelussa kahdellatoista kaistalla tulos oli 2,48 %. Kyse on testikoneen laskenta-ajasta. Fyysisen Dwarfin kuorma on mittaamatta.

[Alkuperäiset mittausrivit](tests/results/0.2.0/) sisältävät vanhan version, yhden muutoksen kontrollin, perusversion, tunnistuskokeilun ja Linux LV2:n tulokset. Selaintestin voi toistaa komennolla `TIME_MS=20000 node tests/profile.cjs dist/*0.2.0*.html`. Lyhyt koe rajaa ongelman syytä, ja yksittäiset lukemat riippuvat koneesta ja kuormasta.

## Kaistakohtainen tunnistuskokeilu

`tests/tuning.cjs` vertasi 50/50-asetusta perusversioon yhdellä, kolmella ja kahdellatoista kaistalla, kaikissa kolmessa stereotilassa sekä normaalilähdöllä ja kuudessa kuuntelutilassa. Tulokset olivat näyte näytteeltä samat. Ääriarvoilla ±24 dB iskun ja jälkisoinnin yhteenlaskun suurin näytevirhe oli 9,54 × 10⁻⁷.

Yhden kokoäänialueen kaistan askeltestissä iskuosuuden paino laski puoleen noin 29, 93 ja 343 ms:ssa, kun Length oli 0, 50 ja 100 %. Tulos riippuu signaalista ja kaistan alataajuudesta. Pitkään tasaisena pysyvän tason 25 %:n nousu 0,100:sta 0,125:een tuotti iskuosuuteen huiput 0,0000, 0,0137 ja 0,0281 vastaavilla Sensitivity-asetuksilla. Herkkyys vaikutti myös Punchin ja Sustainin vahvistuksiin.

Selainajo tarkisti ääniprosessorille lähetetyt arvot, ±100 %:n muunnoksen ±24 desibeliksi, vertailupainikkeen, kahdennentoista kaistan, kaistan jakamisen, oletusarvojen palautuksen ja painikkeiden saavutettavuuden kahdeksassa ikkunakoossa sekä suurennetussa näkymässä.

## Funky Groove

Freesoundin CC0-näyte purettiin stereona ja muunnettiin 48 kHz:iin. Testi käsitteli 2 359 424 näyteparia eli 49,155 sekuntia kokonaisina 128 näytteen lohkoina. Tulo- ja lähtöarvot ovat näytehuippuja.

| Esiasetus | Jakso | Tulo | Lähtö |
| --- | ---: | ---: | ---: |
| Neutral | 4,000 s | −3,90 dBFS | −3,90 dBFS |
| Drum Focus | 49,155 s | −1,56 dBFS | −2,05 dBFS |
| Bass Punch | 49,155 s | −1,56 dBFS | −2,75 dBFS |

Drum Focus -ajossa kaikkien kompressorien vaimennus pysyi nollassa. Bass Punch -asetuksella ARM64- ja x86-64-versioiden kahden ensimmäisen sekunnin suurin näyte-ero oli 1,19 × 10⁻⁷. Kuvakaappaus perustuu Bass Punch -asetukseen ja ensimmäisten 0,96 sekunnin MOD-mittausviesteihin.

QEMU-testit edelsivät yllä kuvattua asennusta ja laitemittauksia. Aiemman napseen syy jäi avoimeksi. Kuunteluarviota ei tehty.
