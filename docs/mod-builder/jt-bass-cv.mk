# Helm Bass Synth Suite · JTBassMIDICVFast
JT_BASS_CV_VERSION = v1.0.0-ui.1
JT_BASS_CV_SITE = $(call github,awkinnunen,Helm-Bass-Synth-Suite,$(JT_BASS_CV_VERSION))
JT_BASS_CV_LICENSE = GPL-3.0+
JT_BASS_CV_LICENSE_FILES = COPYING NOTICE.md
JT_BASS_CV_DEPENDENCIES = lv2
JT_BASS_CV_BUNDLES = JTBassMIDICVFast.lv2

# Cloud Builder accepts a single recipe. Keep the MOD changes with it.
define JT_BASS_CV_MOD_CHANGES
Subject: [PATCH] Add a complete Default preset and identify the JT CV adaptation

These changes target the MOD package for the pinned release.
The audio processing and port layout are unchanged.

--- a/jt/JTBassMIDICVFast.lv2/JTBassMIDI.ttl
+++ b/jt/JTBassMIDICVFast.lv2/JTBassMIDI.ttl
@@ -14,2 +14,2 @@
-	a lv2:Plugin , lv2:MIDIPlugin ;
-	doap:name "JTBAssMIDI CV" ;
+	a lv2:Plugin , lv2:MIDIPlugin , doap:Project ;
+	doap:name "JT Bass MIDI CV" ;
@@ -21 +21,2 @@
-	doap:homepage <https://github.com/jtemple967/JTBassMIDI> ;
+	doap:homepage <https://github.com/awkinnunen/Helm-Bass-Synth-Suite> ;
+	doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://github.com/awkinnunen/Helm-Bass-Synth-Suite> ] ;
@@ -23 +24 @@
-		a doap:GitRepository ;
+		a doap:Repository ;
@@ -27,2 +28,2 @@
-	mod:brand "JT" ;
-	mod:label "JTBAssMIDI CV" ;
+	mod:brand "awkinnunen" ;
+	mod:label "JT Bass MIDI CV" ;
@@ -30,2 +31,2 @@
-	lv2:microVersion 12 ;
-	rdfs:comment "Monophonic bass-to-MIDI converter. Tracks the pitch of a bass guitar and sends MIDI notes with velocity and optional pitch bend. Thru FX affects only the audio output. Pitch, envelope, trigger and MIDI always follow the clean input." ;
+	lv2:microVersion 14 ;
+	rdfs:comment "Adapted from JTBassMIDI by Jonas Temple. Monophonic bass tracker with MIDI and four CV outputs for pitch, envelope, trigger and synth fade. Thru FX affects the audio output. Tracking uses the clean input." ;
@@ -212,2 +213,2 @@
-        modgui:brand "JT" ;
-        modgui:label "JTBAssMIDI CV" ;
+        modgui:brand "awkinnunen" ;
+        modgui:label "JT Bass MIDI CV" ;
--- a/jt/JTBassMIDICVFast.lv2/manifest.ttl
+++ b/jt/JTBassMIDICVFast.lv2/manifest.ttl
@@ -7,0 +8,4 @@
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
