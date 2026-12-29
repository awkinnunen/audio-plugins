# Aallokko Dynamics Shaper

**Aallokko Dynamics Shaper 0.3.3 (LV2 8.2).** Tulo- ja lähtöspektrit lasketaan taustasäikeessä samoista ajanhetkistä. Näkyvä editori pitää laskennan käynnissä. Jos näyttö jää jälkeen, se voi ohittaa kehyksiä ääntä keskeyttämättä. Dwarfin jakosuodin kokoaa vasemman ja oikean kanavan arvot suoraan NEON-rekisteriin. Kaikki 249 porttia, tehdasasetukset ja Guardin toiminta säilyivät. Koonnit kattavat MOD Dwarfin, Duon, Duo X:n, Linux x86-64:n molemmat formaatit sekä kaksi selainversiota.

Aallokko on stereofoninen monikaistakompressori, ekspanderi, gate ja transienttimuokkain MOD Dwarfille, Duolle, Duo X:lle ja Linuxin LV2- ja VST3-isännille. Jokaisessa 1–12 kaistassa on oma kompressori, Punch ja Sustain. Valitun kaistan säätimet ovat aina samassa paikassa. Luode EQ:sta tuttu spektrinäyttö näyttää tulon, lähdön tai molemmat.

![MOD-paneeli, Drum Focus ja Funky Groove -näytteestä mitatut tasot](lv2/modgui/screenshot.png)

## Kaksi paikallista selainversiota

**Drum Focus** on oletus selaimessa, Linuxissa ja MODissa. Kaikissa versioissa on kaistakohtaiset **Sensitivity**- ja **Length**-säätimet. Molempien keskiasento 50 % vastaa aiempaa tunnistusta.

Tavallisen version Punch ja Sustain toimivat välillä ±12 dB. Erillinen `Aallokko-Dynamics-Shaper-0.3.3-Detector.html` tarjoaa prosenttiasteikon ja ±24 dB:n säätövaran. Molemmissa selainversioissa on kuusi kuuntelutilaa ja erillinen säie elävän spektrin laskentaan.

## Guard kaikissa versioissa

**Guard 0 dBFS** on aluksi päällä. Napsauta [Guard-kilpeä](tests/results/0.3.2/guard.png) ohittaaksesi limitterin tai palauttaaksesi sen. Kaikki säätimet liikkuvat vapaasti. Limitteri vaimentaa kumpaakin kanavaa yhtä paljon samasta näytteestä alkaen ilman lisäviivettä. Palautumisen aikavakio on 100 ms. Kilpi välähtää punaisena 200 ms:n ajan, kun limitteri tarttuu huippuun.

**Peak** näyttää Trimin jälkeisen huipun ennen limitteriä. **Out** ja lähtöspektri näyttävät signaalin limitterin jälkeen. Jos Peak näyttää +6 dBFS ja Guard on päällä, Out jää enintään 0 dBFS:ään. Peak-lukeman napsautus nollaa huippumuistin. Raja koskee yksittäisiä näytteitä. Näytteiden väliset huiput voivat olla korkeampia.

Selaimessa sama käsittely toimii pysäytyskuvassa ja toistossa. Erillinen kuuntelusuoja pehmentää voimakkaimpia huippuja Monitor-säädön jälkeen. MODissa ja Linuxissa koko plugarin ohitus palauttaa kuivan signaalin. [Dwarf-paneeli](tests/results/0.3.2/guard-dwarf.png).

## Kokeile ensin

Avaa kokeilu tai perusversio `Aallokko-Dynamics-Shaper-0.3.3.html` paikallisesti ajantasaisessa Firefoxissa tai Chromium-pohjaisessa selaimessa. Siinä on mukana äänenkäsittely, esimerkit ja käyttöohje. Omia äänitiedostoja käsitellään vain selaimessa.

1. Paina **Play**. **Drum Focus** on valmiiksi valittuna. Oletusraita on code_boxin [Funky Groove](https://freesound.org/people/code_box/sounds/566952/). Sen kesto on noin 49 sekuntia. Lähdevalikosta saa myös bassonäytteen.
2. Valitse ensimmäinen kaista. Pienennä **Sustain**-arvoa lyhentääksesi bassorummun jälkisointia ja nosta **Punch**-arvoa vahvistaaksesi alkua. Kuuntele myös ylintä kaistaa. Kokeile siinä pienempää Punch-arvoa peltien iskujen pehmentämiseen.
3. **ON** ohittaa tai palauttaa kaistan prosessoinnin. **SOLO** jättää kuuluviin valitut kaistat. Oikean yläkulman virtapainike ohittaa koko prosessorin. Vertaa samalla äänenvoimakkuudella ja säädä tarvittaessa **Trim**. Selainversion Monitor säätää kuunteluvoimakkuutta lähtömittarin jälkeen. Kuuntelusuoja toimii Monitorin jälkeen.
4. Vertaa **Drum Focus**- ja **Bass Punch** -asetuksia. Kaistapainikkeen **GR**-palkki näyttää vaimennuksen oikealta vasemmalle. **Transient** näyttää valitun kaistan hetkellisen muutoksen. Vaimennus näkyy keskeltä vasemmalle ja vahvistus oikealle. Kaistan vasemmalla puolella on kompressorin siirtokäyrä ennen Makeup-säätöä.

| Esiasetus | Kaistoja | Tarkoitus |
| --- | ---: | --- |
| Drum Focus | 3 | Oletus. Kompressio ja transienttien muokkaus, jakotaajuudet 160 Hz ja 1,4 kHz. Trim +1,5 dB. |
| Neutral | 3 | Jakotaajuudet 160 Hz ja 1,4 kHz. Käsittely on neutraali ja spektri pois päältä. |
| Transient Only | 4 | Entinen nelikaistainen Drum Focus. Punch ja Sustain ilman kompressiota. Jakotaajuudet 115 Hz, 2,2 kHz ja 7,2 kHz. Lähtötason säätö −1 dB. |
| Bass Punch | 3 | Basson, keskialueen ja yläpään eri kompressio ja transienttisäädöt. |
| Five bands | 5 | Tarkempi jako. Jakotaajuudet 86 Hz, 260 Hz, 1,25 kHz ja 4,4 kHz. |
| Single band | 1 | Koko signaali käsitellään yhdessä. |

### Drum Focus

| Kaista | Threshold | Ratio | Attack | Release | Knee | Makeup | Punch | Sustain | Sensitivity | Length |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 20–160 Hz | −22 dB | 2,5:1 | 18 ms | 120 ms | 2 dB | +2 dB | −8,6 dB | +3,4 dB | 60 % | 35 % |
| 160 Hz – 1,4 kHz | −27 dB | 3:1 | 10 ms | 80 ms | 2 dB | +3,3 dB | +7,1 dB | −7,7 dB | 71 % | 79 % |
| 1,4–20 kHz | −45,1 dB | 3,7:1 | 4 ms | 62 ms | 1,5 dB | +8,4 dB | +5,6 dB | −3,7 dB | 38 % | 76 % |

Trim on +1,5 dB. Funky Groove -näytteen huippu oli −1,08 dBFS Linuxin LV2-versiossa 48 kHz:n näytetaajuudella. Tarkista lähtötaso omalla materiaalilla.

Kaikki kolme kaistaa ovat päällä. Stereoasetukset ovat Linked ja Louder channel. Bass Mono ja Solo ovat pois päältä. In+Out näyttää molemmat spektrit. Selaimessa **Custom** kertoo, että olet muokannut asetuksia. Valitse Drum Focus uudelleen palauttaaksesi ne.

## Kompressori, ekspanderi ja gate

**Kaistan OFF-asento** päästää kaistan läpi sellaisenaan. Pehmeän siirtymän jälkeen kompressori, ekspanderi, gate ja transienttimuokkaus lepäävät. Jakosuodattimet ja kevyt tasoseuranta säilyvät käytössä. Iskujen tai jälkisoinnin kuuntelu käynnistää tarvittavan tunnistuksen myös ohitetulla kaistalla.

Ratio-nupin keskikohta on **1:1**. Oikealle kääntäminen kompressoi kynnyksen ylittäviä kohtia, vasemmalle kääntäminen vaimentaa kynnyksen alittavia kohtia. [Ekspanderin](tests/results/0.3.2/expander.png) suhteella **1:2** taso 10 dB kynnyksen alapuolella vaimenee vielä 10 dB, kun Knee on nollassa ja Range sallii sen. Range rajaa vaimennuksen 0–80 desibeliin. Oletusarvo on 60 dB. Kokeile aluksi 12–18 dB, jos haluat säilyttää hiljaisen jälkisoinnin.

Vasen ääriasento avaa [Gate-tilan](tests/results/0.3.2/gate.png). Kynnys määrää portin avautumisen. **Hyst.** kertoo, kuinka monta desibeliä kynnyksen alle tason on laskettava ennen sulkemista. Portti odottaa siellä 25 ms ennen vaimentamista. Molemmissa tiloissa Attack määrää aukeamisajan ja Release vaimenemisajan. Dual Mono seuraa kanavia itsenäisesti. Muissa tiloissa Link valitsee yhteisen tunnistustason.

MOD- ja selainpaneelissa voit myös kirjoittaa Ratio-lukemaan `1:2`, `1:1`, `2:1` tai `Gate`. Isännän omissa säätimissä **Expand** vaihtaa suuntaa ja vanha Ratio säilyttää asteikkonsa 1–20. Gate vastaa asetuksia Expand päällä ja Ratio 20. Jokaisen paikan kaksi lisäporttia ovat valinnaisia. Vanhat projektit latautuvat kompressoritilassa.

## Kompressorin lepotila

**Ratio 1:1** pysäyttää valitun kaistan kompression. Kaistapainikkeessa näkyy **1:1** vaimennuslukeman tilalla. Threshold, Attack, Release ja Knee näkyvät harmaina. Voit muuttaa niitä valmiiksi. Ne tulevat käyttöön, kun nostat Ration yli 1:1. **Makeup**, Punch, Sustain ja kuuntelutoiminnot pysyvät käytettävissä.

Jos kaistalla on vaimennusta, se palautuu pehmeästi 6 ms:n aikavakiolla. Kun vaimennus on poistunut, kaista ohittaa myös kompressorin tasoituksen ja GR-mittauksen. Kun transienttimuokkauskin lepää, vakaa Makeup-kerroin lasketaan vain asetusten muuttuessa.

## Transienttien automaattinen lepotila

Kokeile **Neutral**-asetusta. Harmaat nupit ja **IDLE** kertovat, että valitun kaistan Punch ja Sustain ovat molemmat nollassa. Voit silti säätää nuppeja. Positiivinen tai negatiivinen arvo käynnistää tunnistuksen heti. Voit asettaa Sensitivityn ja Lengthin etukäteen.

Iskujen tai jälkisoinnin kuuntelu käynnistää tunnistuksen valitulla kaistalla. **All · Transients** ja **All · Sustain** käynnistävät sen kaikilla kaistoilla. Koko kaistan kuuntelu ja Δ eivät tarvitse tunnistusta. Kompressori, kaistajako ja mittarit toimivat lepotilassakin.

Paneeli näyttää [lepotilan](tests/results/0.2.1/Detector-idle.png) heti. Äänimoottori antaa vahvistuksen palautua noin 50 ms ja odottaa mahdollisen kuunteluhäivytyksen loppuun ennen kuin se keskeyttää tunnistuksen. Kaistan keskitason kevyt seuranta jatkuu, jotta jo soiva ääni voidaan erottaa uudesta iskusta. Kesken äänen herätetty tunnistin ei tunne aiemman jälkisoinnin koko historiaa.

## Kuulokepainikkeet

| Painikkeen paikka | Mitä kuulet |
| --- | --- |
| Kaistan oikea yläkulma spektrissä | Käsitelty kaista. Painike myös valitsee kaistan. |
| Punchin vieressä | Valitun kaistan iskuosuus |
| Sustainin vieressä | Valitun kaistan jälkisointi |
| All · Transients | Kaikkien miksauksessa kuuluvien kaistojen iskut |
| All · Sustain | Samojen kaistojen jälkisointi |
| All · Δ | Koko käsitelty lähtö Trim mukaan lukien, josta on vähennetty alkuperäinen tulo |

Kuuntelu korvaa stereolähdön sisällön. Kytke se pois napsauttamalla samaa painiketta uudelleen. Vain yksi kuuntelu on kerrallaan aktiivinen. Kolme ensimmäistä tapaa seuraavat kaistan valintaa ja toimivat riippumatta muille kaistoille asetetusta Solosta. Alareunan kolme tapaa noudattavat Solo-valintoja. Peak ja Out näyttävät kuultavaa lähtöä ennen selaimen äänenvoimakkuussäätöä. Ohitus palauttaa tulosignaalin. Esiasetuksen lataaminen palauttaa normaalin kuuntelun.

Jako on pehmeä. Iskuosuus seuraa käsittelemättömästä kaistasta mitattua nopeaa nousua. Jälkisointi sisältää kaiken, mitä iskuosuuteen ei kuulu. Nämä kaksi osaa summautuvat käsitellyksi signaaliksi myös silloin, kun Punch ja Sustain ovat nollassa. Sustain-nuppi vaikuttaa voimakkaimmin äänen vaimenevaan häntään. Kuulokkeista voi siis kuulua myös tasaista ääntä, johon nupilla on vain vähän vaikutusta. Kuuntele koko prosessorin tekemää muutosta Δ-painikkeella.

## Sensitivity ja Length

1. Valitse **Drum Focus** ja napsauta Punchin kuulokkeita. Nosta **Sensitivity**-arvoa, kunnes hiljaisetkin iskut erottuvat. Pienennä sitä, jos jälkisoinnin tasovaihtelu alkaa kuulostaa uusilta iskuilta. Herkkyys vertaa nopeaa ja hitaampaa tasoa keskenään ja vaikuttaa myös vaimenevan hännän tunnistukseen.
2. Lyhennä **Length**-arvoa, kun haluat kuulla lähinnä napautuksen. Kasvata sitä, kun mukaan saa tulla rummun runkoa. Asetus skaalaa vertailukäyrän ja iskuosuuden vaimenemisen aikoja välillä ¼–4 kertaa normaali. Matalien kaistojen ajat ovat valmiiksi pidempiä. Tarkista rajaus myös Sustainin kuulokkeilla.
3. Selaimen **50 / 50** vaihtaa valitun kaistan alkuperäiseen tunnistukseen ja takaisin. Himmeät nupit näyttävät tallessa olevat omat arvot. Nupin liikuttaminen palauttaa oman säädön. Kaksoisnapsautus palauttaa kyseisen nupin keskiasentoon. Kaistan jakaminen kopioi asetukset.
4. Muokkaa määrää Punchilla ja Sustainilla. Laajennetun selainversion asteikolla ±50 % vastaa ±12 dB:n ja ±100 % vastaa ±24 dB:n säätövaraa. Nolla jättää kyseisen muokkauksen pois. Vanhojen esiasetusten vahvistukset säilyvät. Mittari näyttää toteutuvan hetkellisen muutoksen desibeleinä. Suurilla korostuksilla pienennä aluksi Monitor-arvoa ja tarkkaile Peak-lukemaa.

## Paneelin käyttö

- Yläosan yhtenäinen **Threshold**-viiva määrää kynnyksen välillä 0…−60 dBFS. Vedä viivaa tai kaistan numeroa alaspäin laskeaksesi kynnystä. Spektrin dBFS-asteikko näkyy oikealla. Alle −60 dBFS:n tasot on piirretty väljemmälle asteikolle.
- Alaosan katkoviiva säätää kaistan **Makeup**-vahvistusta. Vedä viivaa tai sen lukemaa nollatasosta alaspäin vaimentaaksesi ja ylöspäin vahvistaaksesi. Säätöalue on −30…+30 dB. Kaksoisnapsauta katkoviivan lukemaa palauttaaksesi 0 dB. **Trim** oikeassa alakulmassa säätää koko miksauksen lähtötasoa välillä −12…+12 dB.
- Napsauta kaistaa, sen numeroa tai valintapalkin painiketta. Vedä jakorajaa sivusuunnassa. Kaksoisnapsautus tyhjään kohtaan jakaa kaistan. Plus jakaa logaritmisesti leveimmän jaettavissa olevan kaistan. Uusi kaista perii säädöt. Miinus poistaa valitun kaistan ja liittää sen alueen viereiseen.
- Vedä nuppia ylös tai alas, vieritä tai kirjoita arvo lukemaan. Shift hienosäätää, kaksoisnapsautus palauttaa säätimen perusarvon. Kaistan numeron tai valintapainikkeen kaksoisnapsautus ohittaa kaistan käsittelyn.
- **Attack** ja **Release** määräävät kompressorin reagointiajat. Ratio 1:1 jättää kompressorin vaimennuksen nollaan. **Punch** ja **Sustain** vaikuttavat myös tällöin. Positiiviset arvot vahvistavat ja negatiiviset vaimentavat. Tuloksen suuruus riippuu signaalin voimakkuuden muutoksista.
- **Classic** laskee keskiarvotilassa kanavien kompressiovaimennusten keskiarvon. **Linked** laskee vaimennuksen yhteisestä tasosta. **Louder channel** käyttää suurempaa tasoa molemmissa. **Dual Mono** laskee kummankin kanavan vahvistuksen erikseen. Tällöin GR näyttää suuremman vaimennuksen ja transienttilukema vasemman kanavan muutoksen. **Bass Mono** summaa alimman kaistan monoksi. Yhdellä kaistalla se koskee koko signaalia.
- **Peak** näyttää suurimman näytehuipun ennen Guardia. Linuxin työpöytäpaneelissa lukeman nimi on **Peak Pre**. Napsautus nollaa lukeman sekä spektrin huippukäyrän. **Out** mitataan Guardin jälkeen.
- **⛶** suurentaa editorin ja Esc palauttaa sen. Pienessä ikkunassa käyttöliittymä järjestyy kapeammaksi. MOD-editori näyttää 31 pistettä ja selainversio 241 pistettä välillä 20 Hz – 20 kHz. MODissa analyysi pysähtyy ilman näyttöpyyntöjä noin 2,5 sekunnissa. Selainversion pysäytyskuva lasketaan lähteen ensimmäisistä 0,96 sekunnista.

## LV2 ja MOD

Versio 0.3.3 käyttää nimeä **Aallokko Dynamics Shaper**, tunnistetta `urn:plugarikehitys:aallokko-dynamics-shaper` ja LV2-versiota 8.2. Versiossa 0.3.2 lisätyt valinnaiset portit ovat `guard` (247, oletus 1) ja `guard_active` (248, merkkivalo). Jos vanha isäntä jättää Guard-ohjausportin kytkemättä, alkuperäinen ääni säilyy. Aiemmat 247 porttia säilyttävät version 0.3.1 indeksit ja alkuarvot. Oletusasetus on Drum Focus. Tunniste säilyy samana kuin versioissa 0.1.0, 0.2.0 ja 0.2.1. ZA Multicomp ja Luode ovat erillisiä plugineja. Siinä on kaksi tuloa ja kaksi lähtöä. Yksikanavaisen lähteen voi kytkeä kumpaankin tuloon.

- Dwarfin ARM64-paketti on `Aallokko-Dynamics-Shaper-0.3.3-Dwarf.tar.gz`. Erillinen Linuxin Python 3 -asennin `Aallokko-Dynamics-Shaper-0.3.3-Dwarf.pyz` sisältää saman paketin. Oletustoiminto ja `--check` tarkistavat vain paikallisen paketin. `--status` lukee kytketyn Dwarfin tiedot ja `--install` yrittää ensiasennusta suoran USB-verkkoyhteyden yli. Se kieltäytyy korvaamasta aiempaa asennusta. [Testiraportti](TESTIT.md) sisältää Dwarfin laitemittaukset ja Linuxin yhteensopivuuskokeet.
- Linux x86-64 -työpöytäversioissa on oma skaalautuva X11-paneeli. Pura `-Linux-x86_64-LV2.zip` kansioon `~/.lv2/` ja `-Linux-x86_64-VST3.zip` kansioon `~/.vst3/`. Päivitä tarvittaessa isännän pluginluettelo. Erillinen `-Linux-x86_64.tar.gz` sisältää saman LV2-tunnisteen ja MOD-paneelin ilman X11-editoria. Valitse vain yksi LV2-paketti. [Työpöytäversion ohje](desktop/README.md)
- Säätimien nimet ovat muotoa `b2_punch`. Numero tarkoittaa pysyvää ohjauspaikkaa. Kaistan järjestys taajuusakselilla näkyy parametrissa `b2_position`. Nolla jättää paikan käyttämättä. `b2_end` määrää yläjakotaajuuden, paitsi ylimmällä kaistalla. Kaikkien paikkojen ollessa nollassa prosessori käyttää paikkaa 1. Näyttöalueen 20 Hz ja 20 kHz ulkopuoliset signaalit kuuluvat reunakaistoihin.
- LV2- ja MOD-versioissa kaistan Makeup-portin alaraja on −30 dB. VST3:n automaatiossa aiempi Makeup säilyttää asteikkonsa 0…30 dB. Kunkin kaistan uusi **Makeup cut** vaihtaa sen vaimennukseksi. Nämä 12 kytkintä ovat parametriluettelon lopussa. Aallokon omassa käyttöliittymässä yksi nuppi ja sama katkoviiva hoitavat molemmat suunnat.
- Valinnaiset Sensitivity- ja Length-portit ovat indekseissä 223–246 pareittain. Kytkemättömänä molempien arvo on 50 %. Expand- ja Range-portit ovat indekseissä 199–222. Valinnaiset kuunteluportit ovat `monitor_slot` (197, paikka 1–12) ja `monitor_mode` (198, nolla palauttaa miksauksen ja arvot 1–6 vastaavat kuuloketaulukon järjestystä). Valinnan vaihto häivytetään 12 ms:ssa. Käyttämätön paikka palauttaa miksauksen kaistakuuntelussa.
- Näytteenottotaajuudet ovat 44,1–96 kHz. Äänellä ei ole ennakkoviivettä. Ohitus häivytetään noin 8 ms ja kaistajaon rakenteellinen muutos noin 10 ms. Vakiintunut ohitus välittää kuivan äänen.

## Laskennan optimointi

Yhteinen C-koodi laskee jakosuodinten kertoimet uudelleen jakotaajuuden muuttuessa ja lopettaa asetusten tasoituksen niiden vakiinnuttua. Stereojako käyttää ARM64:llä NEONia ja x86-64:llä SSE2:ta. Selaimessa käytetään WebAssemblyn SIMD-käskyjä, jos selain tukee niitä. Kumpikin HTML-tiedosto sisältää myös tavallisen varaversion. Dwarfin ja selaimen näytekohtaiset tasomuunnokset käyttävät pientä taulukkoa ja polynomeja. Linux x86-64 käyttää kirjaston funktioita `exp2f` ja `log2f`. Pienet numeeriset erot versioon 0.2.0 ovat mahdollisia. [Mittaukset ja vertailut](profilointi/math/README.md) erottavat lepotilan hyödyn muista optimoinneista.

## Rakentaminen ja testit

Aja komennot projektin juuresta Linux x86-64 -koneella. Lähdepaketti sisältää myös generoidut metatiedot, MOD-resurssit ja näyttökuvat.

- `./build.sh` rakentaa Dwarfin ja Linuxin LV2-paketit ja Python-asentimen hakemistoon `dist/`. Tarvitaan Python 3.9+, GNU tar, gzip, gcc ja AArch64-ristikääntäjä. Aseta `CC_ARM` osoittamaan MODin Cortex-A35-työkaluketjun gcc-ohjelmaan. `DWARF_TOOLS` voi vaihtoehtoisesti osoittaa työkaluketjun sisältävään kansioon. Komento `./tools/build-mod-variants.sh` rakentaa lisäksi Duo- ja Duo X -versiot. Aseta `ZIG` osoittamaan Zig 0.17.1 -ohjelmaan.
- `./tools/build-mod-variants.sh` rakentaa lisäksi Duon ARMv7-paketin Zigillä ja Duo X:n ARM64-paketin. Linuxin jaeltavassa LV2-paketissa käytetään komentoa `LV2_GLIBC=2.29 ./build.sh`. Zig linkittää taustasäikeen vanhemman glibc-version kanssa.
- `DPF_DIR=/polku/DPF ./desktop/build.sh` rakentaa Linuxin LV2- ja VST3-paketit editoreineen LV2-koonnin jälkeen. DPF tarvitsee myös Pugl-alimoduulin. Jos paikallista kopiota ei löydy, CMake hakee määritetyn version.
- `ZIG=/polku/zig ./preview/build.sh` tekee molemmat offline-HTML-tiedostot. Molemmissa käytetään samaa signaalinkäsittelyä. Kehityksessä käytettiin Zig 0.17.1:tä. Sama `src/engine.h` käännetään LV2:lle ja WebAssemblylle.
- Vertailua varten `DWARF_MATH=libm NATIVE_MATH=libm ./build.sh` ja `WASM_MATH=libm ./preview/build.sh` palauttavat alkuperäiset tasomuunnokset. Nämä komennot kirjoittavat vastaavat paketit uudelleen. Tavallinen koonti palauttaa optimoidun version.
- `tests/check.sh` testaa puretut paketit. Tarkistusympäristössä tarvitaan lisäksi QEMU AArch64, kohteen sysroot, LV2-tarkistin, lv2info, MODin metatietolukija ja MOD UI, Node ja Playwright, Brave tai Chromium, NumPy, SciPy ja MP3-tuellinen libsndfile. Työkalujen sijainnit voi määrittää muuttujilla `QEMU`, `SYSROOT`, `BUNDLE_CHECKER`, `LV2INFO`, `MOD_SCAN_PATH`, `MOD_UI_HTML`, `NODE_PATH` ja `BROWSER_BIN`. Asetus `RENDER=1` luo MOD-paneelin näyttökuvat uudelleen oikeasta mittausdatasta.
- `python3 tools/source.py` tekee version lähdepaketin. `tests/rebuild.sh` rakentaa siitä uudelleen kaksi LV2-peruspakettia, Dwarf-asentimen ja selainversiot sekä vertaa niitä tavuittain. Erikseen rakennettavat työpöytäversiot ovat mukana lähdepaketissa. [Mittaustulokset](TESTIT.md) kertovat mitä on testattu.

Katso [tekijät ja lähteet](CREDITS.md), [GPL-lisenssi](COPYING), [LV2:n lisenssit](LV2-NOTICE.txt) sekä [selainversion aineistot](preview/NOTICES.txt).
