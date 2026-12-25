# Deusva for MOD Dwarf, Duo X and Duo
DEUSVA_VERSION = v1.1.0-ui.1
DEUSVA_SITE = $(call github,awkinnunen,Deusva,$(DEUSVA_VERSION))
DEUSVA_LICENSE = GPL-3.0+
DEUSVA_LICENSE_FILES = COPYING
DEUSVA_BUNDLES = Usva.lv2

# Carry the local MOD patches in this single-file Cloud Builder recipe.
define DEUSVA_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Deusva

Keep the existing URI, signal processing and port layout.

--- a/lv2/usva.ttl
+++ b/lv2/usva.ttl
@@ -11,11 +11,11 @@
 <urn:plugarikehitys:usva> a lv2:Plugin, lv2:DynamicsPlugin, doap:Project ;
     doap:name "Deusva" ; mod:brand "awkinnunen" ; mod:label "Deusva" ;
-    lv2:minorVersion 2 ; lv2:microVersion 4 ;
-    doap:homepage <https://github.com/awkinnunen/Deusva> ;
+    lv2:minorVersion 2 ; lv2:microVersion 6 ;
+    doap:homepage <https://awkinnunen.github.io/audio-plugins/#deusva> ;
     doap:license <https://spdx.org/licenses/GPL-3.0-or-later.html> ;
-    doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://github.com/awkinnunen/Deusva> ] ;
+    doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://awkinnunen.github.io/audio-plugins/#deusva> ] ;
     lv2:optionalFeature lv2:hardRTCapable, urid:map ;
     lv2:extensionData state:interface ;
-    rdfs:comment "Mono noise reducer. Mute the strings at normal playing volume and press Learn once. Keep quiet for two seconds. Save the pedalboard after calibration. No lookahead." ;
+    rdfs:comment "Deusva is an adaptive four-band noise gate built around IIR filters. Mute the strings and press Learn to capture the noise profile of your rig in two seconds. Each band responds independently, so Deusva can reduce high-frequency hiss while a low note is still ringing. Press Listen to hear what it removes." ;
     lv2:port
     [ a lv2:AudioPort, lv2:InputPort ; lv2:index 0 ; lv2:symbol "in" ; lv2:name "Input" ],
endef

define DEUSVA_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(DEUSVA_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
DEUSVA_POST_PATCH_HOOKS += DEUSVA_APPLY_MOD_CHANGES

define DEUSVA_BUILD_CMDS
	cd $(@D) && $(TARGET_MAKE_ENV) $(TARGET_CC) $(TARGET_CFLAGS) -std=gnu11 -Isrc -ffp-contract=fast -O3 -fno-fast-math -fno-math-errno -fPIC -fvisibility=hidden -shared $(TARGET_LDFLAGS) -Wl,--no-undefined -o usva.so src/usva.c -lm
endef

define DEUSVA_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/Usva.lv2/modgui
	$(INSTALL) -m 0755 $(@D)/usva.so $(TARGET_DIR)/usr/lib/lv2/Usva.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/manifest.ttl $(@D)/lv2/modgui.ttl $(@D)/lv2/default.ttl $(@D)/lv2/usva.ttl $(@D)/COPYING $(@D)/DISCLAIMER.txt $(TARGET_DIR)/usr/lib/lv2/Usva.lv2/
	$(INSTALL) -m 0644 $(@D)/lv2/modgui/* $(TARGET_DIR)/usr/lib/lv2/Usva.lv2/modgui/
endef

$(eval $(generic-package))
