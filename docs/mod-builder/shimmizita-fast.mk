# Shimmizita Fast for MOD
SHIMMIZITA_FAST_VERSION = dwarf-fast-2026-12-21
SHIMMIZITA_FAST_SITE = $(call github,awkinnunen,Shimmizita-Fast,$(SHIMMIZITA_FAST_VERSION))
SHIMMIZITA_FAST_LICENSE = GPL-2.0+
SHIMMIZITA_FAST_LICENSE_FILES = COPYING NOTICE.md LV2-NOTICE.txt
SHIMMIZITA_FAST_BUNDLES = ShimmizitaFast.lv2

# Let the MOD toolchain select the CPU for each device.
define SHIMMIZITA_FAST_BUILD_CMDS
	mkdir -p $(@D)/build
	cd $(@D) && $(TARGET_MAKE_ENV) $(TARGET_CXX) $(TARGET_CXXFLAGS) \
		-std=c++14 -Iinclude -O3 -fno-fast-math -fno-math-errno -ffp-contract=fast \
		-fvisibility=hidden -fvisibility-inlines-hidden -fPIC -shared $(TARGET_LDFLAGS) \
		-Wl,--no-undefined,-z,now,-z,relro -o build/fast.so src/shimmizita.cpp -lm
	cd $(@D) && python3 -B lv2/metadata.py
endef

define SHIMMIZITA_FAST_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/ShimmizitaFast.lv2
	cp -R $(@D)/build/lv2/ShimmizitaFast.lv2/. $(TARGET_DIR)/usr/lib/lv2/ShimmizitaFast.lv2/
	$(INSTALL) -m 0644 $(@D)/NOTICE.md $(@D)/LV2-NOTICE.txt $(TARGET_DIR)/usr/lib/lv2/ShimmizitaFast.lv2/
endef

$(eval $(generic-package))
