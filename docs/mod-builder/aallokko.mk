# Aallokko Dynamics Shaper 0.3.1 for MOD Dwarf, Duo X and Duo
AALLOKKO_VERSION = 0.3.1
AALLOKKO_SITE = https://github.com/awkinnunen/audio-plugins/releases/download/aallokko-v$(AALLOKKO_VERSION)
AALLOKKO_SOURCE = Aallokko-Dynamics-Shaper-$(AALLOKKO_VERSION)-MOD-source.tar.gz
AALLOKKO_LICENSE = GPL-2.0+
AALLOKKO_LICENSE_FILES = COPYING
AALLOKKO_BUNDLES = AallokkoDynamicsShaper.lv2

# Carry the local MOD patches in this single-file Cloud Builder recipe.
define AALLOKKO_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Aallokko Dynamics Shaper

Keep the existing URI, signal processing and port layout.

--- a/lv2/aallokko.ttl
+++ b/lv2/aallokko.ttl
@@ -12,4 +12,5 @@
 @prefix pg: <http://lv2plug.in/ns/ext/port-groups#> .
 @prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+@prefix foaf: <http://xmlns.com/foaf/0.1/> .
 <urn:plugarikehitys:aallokko-dynamics-shaper#master> a pg:InputGroup ; lv2:index 0 ; lv2:name "Master" ; lv2:symbol "master" .
 <urn:plugarikehitys:aallokko-dynamics-shaper#b1> a pg:InputGroup ; lv2:index 1 ; lv2:name "Slot 1" ; lv2:symbol "b1" .
@@ -30,12 +31,18 @@
     rdfs:comment "A targeted Get enables spectrum frames. Each vector contains version, mode and two sets of 31 dB values." .
 
-<urn:plugarikehitys:aallokko-dynamics-shaper> a lv2:Plugin, lv2:CompressorPlugin ;
+<urn:plugarikehitys:aallokko-dynamics-shaper> a lv2:Plugin, lv2:CompressorPlugin, doap:Project ;
     doap:name "Aallokko Dynamics Shaper" ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#aallokko> ;
+    doap:maintainer [
+        a foaf:Person ;
+        foaf:name "awkinnunen" ;
+        foaf:homepage <https://awkinnunen.github.io/audio-plugins/#aallokko>
+    ] ;
     doap:license <https://spdx.org/licenses/GPL-2.0-or-later.html> ;
-    mod:brand "Plugarikehitys" ; mod:label "Aallokko" ;
-    lv2:minorVersion 6 ; lv2:microVersion 2 ;
+    mod:brand "awkinnunen" ; mod:label "Aallokko" ;
+    lv2:minorVersion 6 ; lv2:microVersion 4 ;
     lv2:optionalFeature lv2:hardRTCapable, urid:map ;
     patch:readable <urn:plugarikehitys:aallokko-dynamics-shaper#spectrumFrame> ;
-    rdfs:comment "Stereo multiband compressor, downward expander, gate and transient shaper. Turn Ratio left of 1:1 to expand, fully left to gate. Range limits attenuation. In generic hosts enable Expand and set Ratio to 20 for Gate. Punch, Sustain and Makeup work independently of compression. Sensitivity picks up smaller attacks as you turn it up. Length adjusts the transient window. Both default to 50%." ;
+    rdfs:comment "Aallokko is a stereo multiband compressor and transient designer. You can adjust compression, Punch and Sustain independently in up to twelve bands. Turning up Punch in the mids brings out the crack of a snare while leaving the low end alone." ;
     lv2:port
     [ a lv2:InputPort, lv2:AudioPort ; lv2:index 0 ; lv2:symbol "in_l" ; lv2:name "Left in" ],
--- a/lv2/modgui.ttl
+++ b/lv2/modgui.ttl
@@ -20,5 +20,5 @@
     modgui:screenshot <modgui/screenshot.png> ;
     modgui:thumbnail <modgui/thumbnail.png> ;
-    modgui:brand "Plugarikehitys" ; modgui:label "Aallokko" ;
+    modgui:brand "awkinnunen" ; modgui:label "Aallokko" ;
     modgui:monitoredOutputs [ lv2:symbol "in_meter" ],
         [ lv2:symbol "out_meter" ],
--- a/tools/ports.py
+++ b/tools/ports.py
@@ -146,5 +146,6 @@
         atom:supports patch:Message ]"""
 ports.extend(controls[k] for k in allkeys[len(audio):])
-spec=prefix+''.join(f'<{uri}#{g}> a pg:InputGroup ; lv2:index {i} ; lv2:name "{n}" ; lv2:symbol "{g}" .\n' for i,(g,n) in enumerate(groups.items()))
+spec=prefix+'@prefix foaf: <http://xmlns.com/foaf/0.1/> .\n'
+spec+=''.join(f'<{uri}#{g}> a pg:InputGroup ; lv2:index {i} ; lv2:name "{n}" ; lv2:symbol "{g}" .\n' for i,(g,n) in enumerate(groups.items()))
 spec+=f"""
 <{uri}#spectrumFrame> a rdf:Property ;
@@ -152,12 +153,18 @@
     rdfs:comment "A targeted Get enables spectrum frames. Each vector contains version, mode and two sets of 31 dB values." .
 
-<{uri}> a lv2:Plugin, lv2:CompressorPlugin ;
+<{uri}> a lv2:Plugin, lv2:CompressorPlugin, doap:Project ;
     doap:name "Aallokko Dynamics Shaper" ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#aallokko> ;
+    doap:maintainer [
+        a foaf:Person ;
+        foaf:name "awkinnunen" ;
+        foaf:homepage <https://awkinnunen.github.io/audio-plugins/#aallokko>
+    ] ;
     doap:license <https://spdx.org/licenses/GPL-2.0-or-later.html> ;
-    mod:brand "Plugarikehitys" ; mod:label "Aallokko" ;
-    lv2:minorVersion 6 ; lv2:microVersion 2 ;
+    mod:brand "awkinnunen" ; mod:label "Aallokko" ;
+    lv2:minorVersion 6 ; lv2:microVersion 4 ;
     lv2:optionalFeature lv2:hardRTCapable, urid:map ;
     patch:readable <{uri}#spectrumFrame> ;
-    rdfs:comment "Stereo multiband compressor, downward expander, gate and transient shaper. Turn Ratio left of 1:1 to expand, fully left to gate. Range limits attenuation. In generic hosts enable Expand and set Ratio to 20 for Gate. Punch, Sustain and Makeup work independently of compression. Sensitivity picks up smaller attacks as you turn it up. Length adjusts the transient window. Both default to 50%." ;
+    rdfs:comment "Aallokko is a stereo multiband compressor and transient designer. You can adjust compression, Punch and Sustain independently in up to twelve bands. Turning up Punch in the mids brings out the crack of a snare while leaving the low end alone." ;
     lv2:port
     """+',\n    '.join(ports)+' .\n'
@@ -171,5 +178,5 @@
     modgui:screenshot <modgui/screenshot.png> ;
     modgui:thumbnail <modgui/thumbnail.png> ;
-    modgui:brand "Plugarikehitys" ; modgui:label "Aallokko" ;
+    modgui:brand "awkinnunen" ; modgui:label "Aallokko" ;
     modgui:monitoredOutputs """+',\n        '.join('[ lv2:symbol "'+p['symbol']+'" ]' for p in outputs if not p['symbol'].startswith(('fft','post')))+' ] .\n')
 presets={
endef

define AALLOKKO_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(AALLOKKO_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
AALLOKKO_POST_PATCH_HOOKS += AALLOKKO_APPLY_MOD_CHANGES

define AALLOKKO_BUILD_CMDS
	cd $(@D) && $(TARGET_MAKE_ENV) $(TARGET_CC) $(TARGET_CFLAGS) -std=c11 -O3 -DAALLOKKO_TABLE_MATH -fno-fast-math -fno-math-errno -ffp-contract=off -Iinclude -Isrc -fvisibility=hidden -fPIC -shared $(TARGET_LDFLAGS) -Wl,--no-undefined -o aallokko.so src/plugin.c -lm
endef

define AALLOKKO_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/AallokkoDynamicsShaper.lv2/modgui
	$(INSTALL) -m 0755 $(@D)/aallokko.so $(TARGET_DIR)/usr/lib/lv2/AallokkoDynamicsShaper.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/*.ttl $(@D)/LV2-NOTICE.txt $(@D)/CREDITS.md $(@D)/COPYING $(TARGET_DIR)/usr/lib/lv2/AallokkoDynamicsShaper.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/modgui/* $(TARGET_DIR)/usr/lib/lv2/AallokkoDynamicsShaper.lv2/modgui/
endef

$(eval $(generic-package))
