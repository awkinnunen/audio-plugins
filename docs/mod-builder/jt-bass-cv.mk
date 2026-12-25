# Helm Bass Synth Suite · JTBassMIDICVFast
JT_BASS_CV_VERSION = v1.0.0-ui.1
JT_BASS_CV_SITE = $(call github,awkinnunen,Helm-Bass-Synth-Suite,$(JT_BASS_CV_VERSION))
JT_BASS_CV_LICENSE = GPL-3.0+
JT_BASS_CV_LICENSE_FILES = COPYING NOTICE.md
JT_BASS_CV_DEPENDENCIES = lv2
JT_BASS_CV_BUNDLES = JTBassMIDICVFast.lv2

# Carry the local MOD patches in this single-file Cloud Builder recipe.
define JT_BASS_CV_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for JT Bass MIDI CV

Keep the existing URI, signal processing and port layout.

--- a/jt/JTBassMIDICVFast.lv2/JTBassMIDI.ttl
+++ b/jt/JTBassMIDICVFast.lv2/JTBassMIDI.ttl
@@ -12,6 +12,6 @@
 
 <urn:jt-bassmidi-cv:mod-dwarf-fast>
-	a lv2:Plugin , lv2:MIDIPlugin ;
-	doap:name "JTBAssMIDI CV" ;
+	a lv2:Plugin , lv2:MIDIPlugin , doap:Project ;
+	doap:name "JT Bass MIDI CV" ;
 	doap:license <http://opensource.org/licenses/GPL-3.0> ;
 	doap:developer [
@@ -19,15 +19,16 @@
 		foaf:name "Jonas Temple"
 	] ;
-	doap:homepage <https://github.com/jtemple967/JTBassMIDI> ;
+	doap:homepage <https://awkinnunen.github.io/audio-plugins/#helm> ;
+	doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://awkinnunen.github.io/audio-plugins/#helm> ] ;
 	doap:repository [
-		a doap:GitRepository ;
+		a doap:Repository ;
 		doap:location <https://github.com/jtemple967/JTBassMIDI.git> ;
 		doap:browse <https://github.com/jtemple967/JTBassMIDI>
 	] ;
-	mod:brand "JT" ;
-	mod:label "JTBAssMIDI CV" ;
-	lv2:minorVersion 0 ;
-	lv2:microVersion 12 ;
-	rdfs:comment "Monophonic bass-to-MIDI converter. Tracks the pitch of a bass guitar and sends MIDI notes with velocity and optional pitch bend. Thru FX affects only the audio output. Pitch, envelope, trigger and MIDI always follow the clean input." ;
+	mod:brand "awkinnunen" ;
+	mod:label "JT Bass MIDI CV" ;
+	lv2:minorVersion 2 ;
+	lv2:microVersion 0 ;
+	rdfs:comment "JT Bass MIDI CV is a monophonic pitch tracker that converts a bass guitar signal into MIDI and control voltages. It combines ADF and YIN pitch detection to follow individual notes, slides and bends. Four CV outputs control pitch, dynamics, note onset and the crossfade into Helm." ;
 	lv2:requiredFeature urid:map ;
 	lv2:optionalFeature lv2:hardRTCapable ;
@@ -210,6 +211,6 @@
         modgui:screenshot <modgui/screenshot.png> ;
         modgui:thumbnail <modgui/thumbnail.png> ;
-        modgui:brand "JT" ;
-        modgui:label "JTBAssMIDI CV" ;
+        modgui:brand "awkinnunen" ;
+        modgui:label "JT Bass MIDI CV" ;
         modgui:port [ lv2:index 0 ; lv2:symbol "repluck" ; lv2:name "Repluck" ],
                     [ lv2:index 1 ; lv2:symbol "sensitivity" ; lv2:name "Gate" ],
--- a/jt/JTBassMIDICVFast.lv2/manifest.ttl
+++ b/jt/JTBassMIDICVFast.lv2/manifest.ttl
@@ -6,2 +6,6 @@
 	lv2:binary <JTBassMIDI.so> ;
 	rdfs:seeAlso <JTBassMIDI.ttl> .
+
+@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+<urn:jt-bassmidi-cv:mod-dwarf-fast#default> a pset:Preset ; lv2:appliesTo <urn:jt-bassmidi-cv:mod-dwarf-fast> ;
+    rdfs:label "Default" ; rdfs:seeAlso <default.ttl> .
--- /dev/null
+++ b/jt/JTBassMIDICVFast.lv2/default.ttl
@@ -0,0 +1,26 @@
+@prefix lv2: <http://lv2plug.in/ns/lv2core#> .
+@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+
+<urn:jt-bassmidi-cv:mod-dwarf-fast#default> a pset:Preset ; lv2:appliesTo <urn:jt-bassmidi-cv:mod-dwarf-fast> ;
+    lv2:port [ lv2:symbol "enabled" ; pset:value 1 ],
+        [ lv2:symbol "thru" ; pset:value 1.0 ],
+        [ lv2:symbol "channel" ; pset:value 1 ],
+        [ lv2:symbol "octave" ; pset:value 0 ],
+        [ lv2:symbol "sensitivity" ; pset:value -48.0 ],
+        [ lv2:symbol "dynamics" ; pset:value 0.7 ],
+        [ lv2:symbol "bend_range" ; pset:value 2 ],
+        [ lv2:symbol "hold" ; pset:value 0 ],
+        [ lv2:symbol "release" ; pset:value 0 ],
+        [ lv2:symbol "hold_mode" ; pset:value 0 ],
+        [ lv2:symbol "env_gain" ; pset:value 2.5 ],
+        [ lv2:symbol "pulse_ms" ; pset:value 5 ],
+        [ lv2:symbol "sync" ; pset:value 0 ],
+        [ lv2:symbol "predict" ; pset:value 1 ],
+        [ lv2:symbol "slew" ; pset:value 2 ],
+        [ lv2:symbol "repluck" ; pset:value 55 ],
+        [ lv2:symbol "thru_fx" ; pset:value 0 ],
+        [ lv2:symbol "fuzz_mix" ; pset:value 60 ],
+        [ lv2:symbol "out_gain" ; pset:value 0.0 ],
+        [ lv2:symbol "crossfade" ; pset:value 0 ],
+        [ lv2:symbol "synth_in" ; pset:value 10.0 ],
+        [ lv2:symbol "bass_out" ; pset:value 120.0 ] .
endef

define JT_BASS_CV_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(JT_BASS_CV_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
JT_BASS_CV_POST_PATCH_HOOKS += JT_BASS_CV_APPLY_MOD_CHANGES

define JT_BASS_CV_BUILD_CMDS
	$(TARGET_MAKE_ENV) $(TARGET_CC) $(TARGET_CFLAGS) -std=c11 -O3 -ffp-contract=off -fno-fast-math -fPIC -shared -fvisibility=hidden $(TARGET_LDFLAGS) -Wl,--no-undefined $(@D)/jt/tracker.c -o $(@D)/jt/JTBassMIDICVFast.lv2/JTBassMIDI.so -lm
endef

define JT_BASS_CV_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/JTBassMIDICVFast.lv2/modgui
	cp -R $(@D)/jt/JTBassMIDICVFast.lv2/. $(TARGET_DIR)/usr/lib/lv2/JTBassMIDICVFast.lv2/
	$(INSTALL) -m 0644 $(@D)/COPYING $(@D)/NOTICE.md $(TARGET_DIR)/usr/lib/lv2/JTBassMIDICVFast.lv2/
endef

$(eval $(generic-package))
