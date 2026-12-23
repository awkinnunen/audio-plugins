# Mono LV2 from the Octo Xros release archive with pinned dependencies.
OCTO_XROS_VERSION = 1.0.0
OCTO_XROS_SITE = https://github.com/awkinnunen/PunkXros_LSTM/releases/download/octo-v$(OCTO_XROS_VERSION)-ui.2
OCTO_XROS_SOURCE = OctoXros-source.tar.gz
OCTO_XROS_LICENSE = MIT, BSD-3-Clause, MPL-2.0, ISC
OCTO_XROS_LICENSE_FILES = LICENSE modules/RTNeural/LICENSE dwarf/licenses/Eigen-MPL-2.0.txt dwarf/licenses/json-MIT.txt JUCE/modules/juce_audio_processors/format_types/LV2_SDK/lv2/COPYING
OCTO_XROS_BUNDLES = PunkXros.lv2

# Use the release's fixed-size NEON kernel on AArch64. Keep the Eigen
# reference implementation on the 32-bit Duo. Let MOD select the CPU.
define OCTO_XROS_BUILD_CMDS
	sed -i 's/flags=(-mcpu=cortex-a35)/flags=()/' $(@D)/dwarf/build.sh
	cd $(@D) && kernel=eigen && \
		case "$$($(TARGET_CXX) -dumpmachine)" in aarch64*) kernel=neon;; esac && \
		$(TARGET_MAKE_ENV) CXX="$(TARGET_CXX)" OCTOXROS_KERNEL=$$kernel \
		bash dwarf/build.sh Builds/mod mono dwarf
endef

define OCTO_XROS_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/PunkXros.lv2
	cp -R $(@D)/Builds/mod/PunkXros.lv2/. $(TARGET_DIR)/usr/lib/lv2/PunkXros.lv2/
	$(INSTALL) -m 0644 $(@D)/JUCE/modules/juce_audio_processors/format_types/LV2_SDK/lv2/COPYING \
		$(TARGET_DIR)/usr/lib/lv2/PunkXros.lv2/COPYING
endef

$(eval $(generic-package))
