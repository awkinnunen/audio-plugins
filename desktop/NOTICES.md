# Desktop effects and third-party notices

Independent builds by awkinnunen, December 2026. These distributions are free software under the GNU General Public License, version 3, without warranty. See COPYING. The source licenses for individual components are retained. The complete corresponding source, including the pinned libraries, models, artwork, modifications and build scripts, is distributed with the binaries.

[Deusva 1.1.0 desktop source](https://github.com/awkinnunen/Deusva/releases/download/v1.1.0/Deusva-desktop-source.zip) · [ZaMultiCompX2 Extended 1.0.2 desktop source](https://github.com/awkinnunen/audio-plugins/releases/download/zam-1.0.2/Desktop-source.zip) · [Original collection source](https://github.com/awkinnunen/audio-plugins/releases/download/desktop-2026-12-18/Desktop-source.zip) · [Build instructions](https://github.com/awkinnunen/audio-plugins/tree/desktop-2026-12-18/desktop)

## Audio engines and panels

- [Deusva](https://github.com/awkinnunen/Deusva), awkinnunen, GPL v3 or later. Native hosts save the learned profile alongside the controls.
- [Shimmizita Fast](https://github.com/awkinnunen/Shimmizita-Fast) is an optimized adaptation of Guitarix Gxshimmizita. Original Guitarix LV2 copyright © 2012 Hermann Meyer, Andreas Degert, Pete Shorthose and Steve Poskitt, GPL v2 or later. The Fast engine, panel, tests and packaging differ. See Guitarix.md for credits and the source archive for the original Faust sources.
- [ZaMultiCompX2 Extended](https://github.com/awkinnunen/ZaMultiCompX2-Extended) extends ZaMultiCompX2 by Damien Zammit, copyright © 2014, GPL v2 or later. The optimized engine, additional detector options, bass sum and MOD panel are described in ZaMultiComp.md. For VST3 and AU the adapter retains the processing code and replaces the DPF host interface.
- [Octo Xros and Octo Xros-ST](https://github.com/awkinnunen/PunkXros_LSTM/tree/codex/octo-xros) use the code, neural model and graphics from [PunkXros_LSTM](https://github.com/gmoican/PunkXros_LSTM/tree/v1.0.0), copyright © 2024 Guillermo Moñino Cánovas, MIT. The adaptations add the low-band controls, ST edition, LV2 ports and desktop panels. TightSquash uses time constants and the control curve of [OctoBASS Tight](https://github.com/gianni-cappelletti/October-Production-Co/blob/c895d4ca4d3e055f4da1533d599fae2bd8dee066/libs/octobass-core/src/VCACompressor.cpp) as a reference. RTNeural by Jatin Chowdhury and JSON for Modern C++ by Niels Lohmann are MIT licensed. Eigen is provided under MPL 2.0. Its source is in desktop/vendor/RTNeural/modules/Eigen in the complete source archive.

The native editors are new implementations of the MOD panels. The build scripts in desktop/tools identify all exact revisions, build the original LV2 audio processors for Linux, adapt the other host interfaces and disable an unused window capture call in JUCE on macOS. No affiliation with the original authors or platform vendors is implied.

## Frameworks

JUCE 7.0.11, copyright Raw Material Software Limited, is used under the GNU GPL v3 option. Its permissive modules retain their ISC terms. The bundled Steinberg VST3 SDK is used under its GPL v3 option. VST is a trademark of Steinberg Media Technologies GmbH. The Apple Audio Unit SDK is distributed under Apache 2.0. The LV2 headers and DPF carry their own permissive notices.

This software is based in part on the work of the Independent JPEG Group. It also uses libpng and zlib as supplied with JUCE. The accompanying license files and original source headers give the full terms and credits.

## Earlier Octo Xros Linux releases

The Punk Xros and Punk Xros-ST VST3 bundles from octo-v1.0.0 and the linked downloads in octo-v1.0.0-neon use the same MIT-licensed upstream model and graphics, JUCE, RTNeural, Eigen and JSON. These notices also accompany those earlier bundles. The source archive includes the old source in desktop/vendor/octo-legacy and the NEON revision in desktop/vendor/octo. For the original build, use the appropriate directory with desktop/vendor/JUCE at JUCE and desktop/vendor/RTNeural at modules/RTNeural, as in the original git submodule layout. Follow its README and CMakeLists.txt. The new desktop panels belong only to the new desktop distribution.
