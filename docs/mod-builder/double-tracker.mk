# Double Tracker for MOD Dwarf, Duo X and Duo
DOUBLE_TRACKER_VERSION = c55485a5cea24d3a94af517c0d8eda89bea675f5
DOUBLE_TRACKER_SITE = $(call github,awkinnunen,Double-Tracker,$(DOUBLE_TRACKER_VERSION))
DOUBLE_TRACKER_LICENSE = GPL-3.0, ISC
DOUBLE_TRACKER_LICENSE_FILES = COPYING NOTICES.md dwarf/include/LV2-header-notice.txt
DOUBLE_TRACKER_BUNDLES = DoubleTracker.lv2

# The upstream generator uses only the build host's Python 3 standard library.
# Adapt std::clamp in temporary sources as in tools/dwarf.sh for C++14 targets.
# Carry the local MOD patches in this single-file Cloud Builder recipe.
define DOUBLE_TRACKER_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Double Tracker

Keep the existing URI, signal processing and port layout.

--- a/dwarf/ports.py
+++ b/dwarf/ports.py
@@ -79,16 +79,29 @@
             print('constexpr float '+label+'[]={'+values+'};',file=f)
         print('}',file=f)
+    default = ',\n        '.join(
+        f'[ lv2:symbol "{p[0]}" ; pset:value {p[3]} ]' for p in controls)
+    (stage/'default.ttl').write_text(prefix+f"""
+@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+<{URI}#default> a pset:Preset ; lv2:appliesTo <{URI}> ;
+    lv2:port {default} .
+""")
     (stage/'manifest.ttl').write_text(prefix+f"""
 <{URI}> a lv2:Plugin ;
     lv2:binary <double-tracker.so> ;
     rdfs:seeAlso <double-tracker.ttl>, <modgui.ttl> .
+@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+<{URI}#default> a pset:Preset ; lv2:appliesTo <{URI}> ;
+    rdfs:label "Default" ; rdfs:seeAlso <default.ttl> .
 """)
     declaration = ',\n        '.join(make_port(i,p) for i,p in enumerate(ports))
     (stage/'double-tracker.ttl').write_text(prefix+f"""@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
-<{URI}> a lv2:Plugin, lv2:SpatialPlugin ;
+<{URI}> a lv2:Plugin, lv2:SpatialPlugin, doap:Project ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#double-tracker> ;
+    doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://awkinnunen.github.io/audio-plugins/#double-tracker> ] ;
+    doap:license <https://spdx.org/licenses/GPL-3.0-only.html> ;
     doap:name "Double Tracker" ;
-    mod:brand "Plugarikehitys" ; mod:label "Double Tracker" ;
-    rdfs:comment "A single adaptive double with a dry low band for bass and guitar. Mono in, stereo out." ;
-    lv2:minorVersion 2 ; lv2:microVersion 2 ;
+    mod:brand "awkinnunen" ; mod:label "Double Tracker" ;
+    rdfs:comment "Double Tracker is a real-time stereo doubler for bass and guitar. It creates a second voice from a mono input, varying the timing and pitch slightly as you play. Bass Mono keeps the lows centred and Body Width controls the stereo spread of the low mids." ;
+    lv2:minorVersion 2 ; lv2:microVersion 4 ;
     lv2:optionalFeature lv2:hardRTCapable ;
     lv2:port
@@ -123,5 +136,5 @@
     modgui:screenshot <modgui/screenshot.png> ;
     modgui:thumbnail <modgui/thumbnail.png> ;
-    modgui:brand "Plugarikehitys" ; modgui:label "Double Tracker" ;
+    modgui:brand "awkinnunen" ; modgui:label "Double Tracker" ;
     modgui:port {panel}
 ] .
endef

define DOUBLE_TRACKER_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(DOUBLE_TRACKER_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
DOUBLE_TRACKER_POST_PATCH_HOOKS += DOUBLE_TRACKER_APPLY_MOD_CHANGES

define DOUBLE_TRACKER_BUILD_CMDS
	cd $(@D) && python3 -B tools/prepare.py
	mkdir -p $(@D)/dwarf/build/arm
	cd $(@D) && for f in src/*.cpp; do \
		sed 's/std::clamp(/dtClamp(/g' "$$f" > "dwarf/build/arm/$$(basename "$$f")" || exit 1; \
	done
	cd $(@D)/dwarf && $(TARGET_MAKE_ENV) $(TARGET_CXX) $(TARGET_CXXFLAGS) \
		-O3 -std=c++14 -fno-fast-math -ffp-contract=off -fno-rtti -fno-exceptions \
		-I. -I../src -Ibuild -Iinclude -include compat.hpp -fPIC -fvisibility=hidden \
		-shared $(TARGET_LDFLAGS) -Wl,--no-undefined -Wl,--as-needed \
		plugin.cpp build/arm/*.cpp -o build/stage/DoubleTracker.lv2/double-tracker.so
endef

define DOUBLE_TRACKER_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/DoubleTracker.lv2
	cp -R $(@D)/dwarf/build/stage/DoubleTracker.lv2/. $(TARGET_DIR)/usr/lib/lv2/DoubleTracker.lv2/
	$(INSTALL) -m 0644 $(@D)/COPYING $(@D)/NOTICES.md $(TARGET_DIR)/usr/lib/lv2/DoubleTracker.lv2/
endef

$(eval $(generic-package))
