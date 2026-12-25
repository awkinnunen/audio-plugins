# Luode EQ 0.9.1 for MOD Dwarf, Duo X and Duo
LUODE_EQ_VERSION = 0.9.1
LUODE_EQ_SITE = https://github.com/awkinnunen/audio-plugins/releases/download/luode-eq-v$(LUODE_EQ_VERSION)
LUODE_EQ_SOURCE = Luode-EQ-$(LUODE_EQ_VERSION)-MOD-source.tar.gz
LUODE_EQ_LICENSE = GPL-2.0+
LUODE_EQ_LICENSE_FILES = COPYING
LUODE_EQ_BUNDLES = LuodeEQ.lv2

# Carry the local MOD patches in this single-file Cloud Builder recipe.
define LUODE_EQ_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Luode EQ

Keep the existing URI, signal processing and port layout.

--- a/lv2/luode.ttl
+++ b/lv2/luode.ttl
@@ -12,4 +12,5 @@
 @prefix pg: <http://lv2plug.in/ns/ext/port-groups#> .
 @prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+@prefix foaf: <http://xmlns.com/foaf/0.1/> .
 <urn:plugarikehitys:luode-eq-stereo#b1> a pg:InputGroup ; lv2:index 0 ; lv2:name "Band 1" ; lv2:symbol "b1" .
 <urn:plugarikehitys:luode-eq-stereo#b2> a pg:InputGroup ; lv2:index 1 ; lv2:name "Band 2" ; lv2:symbol "b2" .
@@ -32,12 +33,18 @@
     rdfs:comment "A targeted Get enables spectrum frames. Each vector contains version, mode and two sets of 31 dB values." .
 
-<urn:plugarikehitys:luode-eq-stereo> a lv2:Plugin, lv2:ParaEQPlugin ;
+<urn:plugarikehitys:luode-eq-stereo> a lv2:Plugin, lv2:ParaEQPlugin, doap:Project ;
     doap:name "Luode EQ" ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#luode> ;
+    doap:maintainer [
+        a foaf:Person ;
+        foaf:name "awkinnunen" ;
+        foaf:homepage <https://awkinnunen.github.io/audio-plugins/#luode>
+    ] ;
     doap:license <https://spdx.org/licenses/GPL-2.0-or-later.html> ;
-    mod:brand "Plugarikehitys" ; mod:label "Luode EQ" ;
-    lv2:minorVersion 16 ; lv2:microVersion 2 ;
+    mod:brand "awkinnunen" ; mod:label "Luode EQ" ;
+    lv2:minorVersion 16 ; lv2:microVersion 4 ;
     lv2:optionalFeature lv2:hardRTCapable, urid:map ;
     patch:readable <urn:plugarikehitys:luode-eq-stereo#spectrumFrame> ;
-    rdfs:comment "Stereo dynamic EQ based on x42 fil4. Five initial bands, expandable to twelve bell or shelf bands with linked stereo, mid or side processing. Cut and Boost use automatic dynamics by default. Choose Manual for fixed timing and threshold. Tilt pivots around the band frequency. Dynamic Cut balances lows and highs, Boost increases contrast. Independent low and high cuts. Drag nodes and scroll for width. Overlay 20 Hz to 20 kHz input and output spectra with extended bass resolution or disable analysis to save DSP." ;
+    rdfs:comment "Luode is a dynamic parametric EQ with up to twelve bands. Each band can process the full stereo signal, the Mid or the Side. Choose a fixed cut or boost, let Auto follow your playing, or set the threshold, ratio, attack and release yourself." ;
     lv2:port
     [ a lv2:InputPort, lv2:AudioPort ; lv2:index 0 ; lv2:symbol "in_l" ; lv2:name "Input L" ],
--- a/lv2/modgui.ttl
+++ b/lv2/modgui.ttl
@@ -20,5 +20,5 @@
     modgui:screenshot <modgui/screenshot.png> ;
     modgui:thumbnail <modgui/thumbnail.png> ;
-    modgui:brand "Plugarikehitys" ; modgui:label "Luode EQ" ;
+    modgui:brand "awkinnunen" ; modgui:label "Luode EQ" ;
     modgui:monitoredOutputs [ lv2:symbol "delta1" ],
         [ lv2:symbol "delta2" ],
--- a/tools/ports.py
+++ b/tools/ports.py
@@ -180,5 +180,6 @@
         atom:supports patch:Message ]"""
 ports.extend(controls[k] for k in allkeys[len(audio):])
-spec=prefix+''.join(f'<{uri}#{g}> a pg:InputGroup ; lv2:index {i} ; lv2:name "{n}" ; lv2:symbol "{g}" .\n' for i,(g,n) in enumerate(groups.items()))
+spec=prefix+'@prefix foaf: <http://xmlns.com/foaf/0.1/> .\n'
+spec+=''.join(f'<{uri}#{g}> a pg:InputGroup ; lv2:index {i} ; lv2:name "{n}" ; lv2:symbol "{g}" .\n' for i,(g,n) in enumerate(groups.items()))
 spec+=f"""
 <{uri}#spectrumFrame> a rdf:Property ;
@@ -186,12 +187,18 @@
     rdfs:comment "A targeted Get enables spectrum frames. Each vector contains version, mode and two sets of 31 dB values." .
 
-<{uri}> a lv2:Plugin, lv2:ParaEQPlugin ;
+<{uri}> a lv2:Plugin, lv2:ParaEQPlugin, doap:Project ;
     doap:name "Luode EQ" ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#luode> ;
+    doap:maintainer [
+        a foaf:Person ;
+        foaf:name "awkinnunen" ;
+        foaf:homepage <https://awkinnunen.github.io/audio-plugins/#luode>
+    ] ;
     doap:license <https://spdx.org/licenses/GPL-2.0-or-later.html> ;
-    mod:brand "Plugarikehitys" ; mod:label "Luode EQ" ;
-    lv2:minorVersion 16 ; lv2:microVersion 2 ;
+    mod:brand "awkinnunen" ; mod:label "Luode EQ" ;
+    lv2:minorVersion 16 ; lv2:microVersion 4 ;
     lv2:optionalFeature lv2:hardRTCapable, urid:map ;
     patch:readable <{uri}#spectrumFrame> ;
-    rdfs:comment "Stereo dynamic EQ based on x42 fil4. Five initial bands, expandable to twelve bell or shelf bands with linked stereo, mid or side processing. Cut and Boost use automatic dynamics by default. Choose Manual for fixed timing and threshold. Tilt pivots around the band frequency. Dynamic Cut balances lows and highs, Boost increases contrast. Independent low and high cuts. Drag nodes and scroll for width. Overlay 20 Hz to 20 kHz input and output spectra with extended bass resolution or disable analysis to save DSP." ;
+    rdfs:comment "Luode is a dynamic parametric EQ with up to twelve bands. Each band can process the full stereo signal, the Mid or the Side. Choose a fixed cut or boost, let Auto follow your playing, or set the threshold, ratio, attack and release yourself." ;
     lv2:port
     """+',\n    '.join(ports)+' .\n'
@@ -205,5 +212,5 @@
     modgui:screenshot <modgui/screenshot.png> ;
     modgui:thumbnail <modgui/thumbnail.png> ;
-    modgui:brand "Plugarikehitys" ; modgui:label "Luode EQ" ;
+    modgui:brand "awkinnunen" ; modgui:label "Luode EQ" ;
     modgui:monitoredOutputs """+',\n        '.join('[ lv2:symbol "'+p['symbol']+'" ]' for p in outputs if not p['symbol'].startswith(('fft','post')))+' ] .\n')
 presets={
endef

define LUODE_EQ_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(LUODE_EQ_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
LUODE_EQ_POST_PATCH_HOOKS += LUODE_EQ_APPLY_MOD_CHANGES

define LUODE_EQ_BUILD_CMDS
	cd $(@D) && $(TARGET_MAKE_ENV) $(TARGET_CC) $(TARGET_CFLAGS) -std=c11 -O3 -fno-fast-math -fno-math-errno -ffp-contract=off -Iinclude -Isrc -fvisibility=hidden -fPIC -shared $(TARGET_LDFLAGS) -Wl,--no-undefined -o luode.so src/plugin.c -lm
endef

define LUODE_EQ_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/LuodeEQ.lv2/modgui
	$(INSTALL) -m 0755 $(@D)/luode.so $(TARGET_DIR)/usr/lib/lv2/LuodeEQ.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/*.ttl $(@D)/lv2/LV2-NOTICE.txt $(@D)/CREDITS.md $(@D)/COPYING $(TARGET_DIR)/usr/lib/lv2/LuodeEQ.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/modgui/* $(TARGET_DIR)/usr/lib/lv2/LuodeEQ.lv2/modgui/
endef

$(eval $(generic-package))
