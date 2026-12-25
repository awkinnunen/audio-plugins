# Overglint for MOD Dwarf, Duo X and Duo
OVERGLINT_VERSION = 18ef439477c0e2e283157a5a29aa342557cb1ad0
OVERGLINT_SITE = $(call github,awkinnunen,Overglint,$(OVERGLINT_VERSION))
OVERGLINT_LICENSE = GPL-3.0+
OVERGLINT_LICENSE_FILES = COPYING
OVERGLINT_BUNDLES = Overglint.lv2

# Match the published AArch64 render while preserving finite input checks.
# Carry the local MOD patches in this single-file Cloud Builder recipe.
define OVERGLINT_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Overglint

Keep the existing URI, signal processing and port layout.

--- a/metadata/overglint.ttl
+++ b/metadata/overglint.ttl
@@ -6,13 +6,11 @@
 @prefix units: <http://lv2plug.in/ns/extensions/units#> .
 @prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
-<urn:plugarikehitys:a-stretch> a lv2:Plugin, lv2:DynamicsPlugin, doap:Project ; doap:homepage <https://github.com/awkinnunen/Overglint> ;
+<urn:plugarikehitys:a-stretch> a lv2:Plugin, lv2:DynamicsPlugin, doap:Project ; doap:homepage <https://awkinnunen.github.io/audio-plugins/#overglint> ;
     mod:brand "awkinnunen" ;
     mod:label "Overglint" ;
-    doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://github.com/awkinnunen/Overglint> ] ;
+    doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://awkinnunen.github.io/audio-plugins/#overglint> ] ;
     doap:name "Overglint" ;
     doap:license <https://spdx.org/licenses/GPL-3.0-or-later.html> ;
-    rdfs:comment """A four-band parallel audio enhancer with a harmonic exciter and independent Dyno saturation.
-
-Overglint adds its own dynamically processed bands to the dry signal. Upper Bands mixes the two high bands into the dry signal to bring out breath and vocal detail. All Bands uses all four bands. Each band has its own switch and threshold. Dyno adds an independent saturation return with Pre, Parallel and Post routing. Raise Dyno Amount to hear it. Mix affects Upward Comp and Exciter.""" ;
+    rdfs:comment "Overglint is a stereo audio enhancer based on the four-band design described in Ray Dolby’s paper “An Audio Noise Reduction System”. It uses upward compression to bring out quiet details. The Exciter adds upper harmonics, while the adaptive saturation stage draws on Airwindows’ Dyno." ;
     lv2:minorVersion 4 ; lv2:microVersion 0 ; lv2:port
 [ a lv2:InputPort, lv2:AudioPort ; lv2:index 0 ; lv2:symbol "in_l" ; lv2:name "Left In" ],
endef

define OVERGLINT_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(OVERGLINT_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
OVERGLINT_POST_PATCH_HOOKS += OVERGLINT_APPLY_MOD_CHANGES

define OVERGLINT_BUILD_CMDS
	cd $(@D) && $(TARGET_MAKE_ENV) $(TARGET_CC) $(TARGET_CFLAGS) -std=gnu11 -Iinclude -O3 -fno-fast-math -ffp-contract=fast -fno-math-errno -fPIC -fvisibility=hidden -shared $(TARGET_LDFLAGS) -Wl,--no-undefined -o overglint.so overglint.c -lm
	cd $(@D) && sed 's/lv2:minorVersion 4 ; lv2:microVersion 0/lv2:minorVersion 6 ; lv2:microVersion 4/' metadata/overglint.ttl > overglint.ttl && cat metadata/meter-ports.inc >> overglint.ttl
	cd $(@D) && sed '/modgui:monitoredOutputs/c\ ] .' metadata/modgui.ttl > modgui.ttl
endef

define OVERGLINT_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/Overglint.lv2/modgui
	$(INSTALL) -m 0755 $(@D)/overglint.so $(TARGET_DIR)/usr/lib/lv2/Overglint.lv2/
	$(INSTALL) -m 0644 $(@D)/metadata/manifest.ttl $(@D)/modgui.ttl $(@D)/metadata/default.ttl $(@D)/overglint.ttl $(@D)/COPYING $(@D)/DISCLAIMER.txt $(@D)/THIRD-PARTY-NOTICES.txt $(TARGET_DIR)/usr/lib/lv2/Overglint.lv2/
	$(INSTALL) -m 0644 $(@D)/modgui/*.js $(@D)/modgui/*.html $(@D)/modgui/*.css $(@D)/modgui/screenshot.png $(@D)/modgui/thumbnail.png $(TARGET_DIR)/usr/lib/lv2/Overglint.lv2/modgui/
endef

$(eval $(generic-package))
