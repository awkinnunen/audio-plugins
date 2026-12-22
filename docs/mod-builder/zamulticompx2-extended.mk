# ZaMultiCompX2 Extended for MOD. The release source archive includes DPF.
ZAMULTICOMPX2_EXTENDED_VERSION = 1.0.2
ZAMULTICOMPX2_EXTENDED_SITE = https://github.com/awkinnunen/ZaMultiCompX2-Extended/releases/download/v1.0.2-ui.1
ZAMULTICOMPX2_EXTENDED_SOURCE = ZaMultiCompX2-Extended-$(ZAMULTICOMPX2_EXTENDED_VERSION)-source.tar.gz
ZAMULTICOMPX2_EXTENDED_LICENSE = GPL-2.0+, ISC
ZAMULTICOMPX2_EXTENDED_LICENSE_FILES = COPYING CREDITS.md NOTICE.DPF NOTICE.LV2
ZAMULTICOMPX2_EXTENDED_BUNDLES = ZaMultiCompX2Extended.lv2

# Generate the TTL with a native copy of the processor. Build the target
# processor separately, using the same DPF revision and plug-in sources.
define ZAMULTICOMPX2_EXTENDED_BUILD_CMDS
	$(MAKE) -C $(@D) NOOPT=true PKG_CONFIG=false CC="$(HOSTCC)" CXX="$(HOSTCXX)"
	mkdir -p $(@D)/arm
	cp -R $(@D)/plugin $(@D)/arm/
	ln -sfn ../dpf $(@D)/arm/dpf
	$(TARGET_MAKE_ENV) CFLAGS="$(TARGET_CFLAGS)" CXXFLAGS="$(TARGET_CXXFLAGS)" \
		LDFLAGS="$(TARGET_LDFLAGS)" $(MAKE) -C $(@D)/arm/plugin lv2 \
		NOOPT=true PKG_CONFIG=false CROSS_COMPILING=true \
		CC="$(TARGET_CC)" CXX="$(TARGET_CXX)" AR="$(TARGET_AR)"
endef

define ZAMULTICOMPX2_EXTENDED_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/ZaMultiCompX2Extended.lv2
	cp -R $(@D)/bin/ZaMultiCompX2Extended.lv2/. $(TARGET_DIR)/usr/lib/lv2/ZaMultiCompX2Extended.lv2/
	$(INSTALL) -m 0755 $(@D)/arm/bin/ZaMultiCompX2Extended.lv2/ZaMultiCompX2Extended.so \
		$(TARGET_DIR)/usr/lib/lv2/ZaMultiCompX2Extended.lv2/
endef

$(eval $(generic-package))
