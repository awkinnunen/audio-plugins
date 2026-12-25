# Helm Bass Synth Suite · HelmBassLiveFast
HELM_BASS_VERSION = v1.0.0-ui.1
HELM_BASS_SITE = $(call github,awkinnunen,Helm-Bass-Synth-Suite,$(HELM_BASS_VERSION))
HELM_BASS_LICENSE = GPL-3.0+, CC-BY-4.0
HELM_BASS_LICENSE_FILES = COPYING NOTICE.md FACTORY.txt
HELM_BASS_DEPENDENCIES = lv2
HELM_BASS_BUNDLES = HelmBassLiveFast.lv2

# Carry the local MOD patches in this single-file Cloud Builder recipe.
define HELM_BASS_MOD_CHANGES
Subject: [PATCH] Set the MOD homepage, description and LV2 version for Helm Synth for bass

Keep the existing URI, signal processing and port layout.

--- a/helm/ui/modgui.ttl
+++ b/helm/ui/modgui.ttl
@@ -9,4 +9,5 @@
     modgui:thumbnail <modgui/thumbnail.png> ;
     modgui:monitoredOutputs [ lv2:symbol "clock_monitor" ] ;
+    modgui:brand "awkinnunen" ; modgui:label "Helm Synth for bass" ;
     modgui:port [ lv2:index 0 ; lv2:symbol "cut" ; lv2:name "Cutoff (MIDI)" ],
       [ lv2:index 1 ; lv2:symbol "res" ; lv2:name "Resonance" ],
--- a/helm/ui/panel.js
+++ b/helm/ui/panel.js
@@ -195,4 +195,5 @@
     var groups = JSON.parse(tree.querySelector(".hb-results").dataset.groups);
     var categories = tree.querySelector(".hb-categories");
+    groups["urn:helm-bass:mod-dwarf:live-fast#default"] = "Live + MIDI / CV";
     var branch = tree.querySelector(".hb-branch");
     var items = tree.querySelector(".hb-items");
--- a/helm/dwarf/metadata/helm.ttl
+++ b/helm/dwarf/metadata/helm.ttl
@@ -11,9 +11,12 @@
 @prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
 
-<urn:helm-bass:mod-dwarf:live-fast> a lv2:Plugin, lv2:InstrumentPlugin ;
-  doap:name "Helm Synth for bass" ; mod:brand "Helm" ; mod:label "Synth for bass" ;
+<urn:helm-bass:mod-dwarf:live-fast> a lv2:Plugin, lv2:InstrumentPlugin, doap:Project ;
+  doap:homepage <https://awkinnunen.github.io/audio-plugins/#helm> ;
+  doap:maintainer [ <http://xmlns.com/foaf/0.1/name> "awkinnunen" ; <http://xmlns.com/foaf/0.1/homepage> <https://awkinnunen.github.io/audio-plugins/#helm> ] ;
+  doap:developer [ <http://xmlns.com/foaf/0.1/name> "Matt Tytel" ] ;
+  doap:name "Helm Synth for bass" ; mod:brand "awkinnunen" ; mod:label "Helm Synth for bass" ;
   doap:license <https://www.gnu.org/licenses/gpl-3.0.html> ;
-  rdfs:comment "JT Live takes Audio, Pitch, Envelope, Trigger and optional Synth Fade CV. The bass feeds the voice filter until Pitch rises above zero. Modes 0 to 2 retain the standalone synth." ;
-  lv2:requiredFeature urid:map ; lv2:minorVersion 0 ; lv2:microVersion 14 ;
+  rdfs:comment "Helm Synth for bass is a polyphonic MIDI synthesizer based on Matt Tytel’s Helm. You can play up to eight voices from a MIDI keyboard or use JT Bass MIDI CV to play the synth with a bass guitar. In JT Live mode, you hear the pluck through Helm’s filter while JT detects the pitch. With Crossfade enabled in JT, the bass fades out and the synth fades in as soon as the pitch locks." ;
+  lv2:requiredFeature urid:map ; lv2:minorVersion 2 ; lv2:microVersion 0 ;
   lv2:port [ a lv2:InputPort, atom:AtomPort ; atom:bufferType atom:Sequence ; atom:supports midi:MidiEvent, time:Position ;
     lv2:index 0 ; lv2:symbol "midi" ; lv2:name "MIDI In" ; lv2:portProperty lv2:connectionOptional ],
@@ -564,5 +567,5 @@
     lv2:scalePoint [ rdfs:label "Internal" ; rdf:value 0 ], [ rdfs:label "Host" ; rdf:value 1 ] ],
   [ a lv2:InputPort, lv2:ControlPort ;
-    lv2:index 172 ; lv2:symbol "host_bpm" ; lv2:name "Host Tempo" ; units:unit units:bpm ; lv2:designation time:beatsPerMinute ; lv2:portProperty lv2:connectionOptional, lv2:notOnGUI ;
+    lv2:index 172 ; lv2:symbol "host_bpm" ; lv2:name "Host Tempo" ; units:unit units:bpm ; lv2:designation time:beatsPerMinute ; lv2:portProperty lv2:connectionOptional, <http://lv2plug.in/ns/ext/port-props#notOnGUI> ;
     lv2:minimum 0 ; lv2:maximum 300 ; lv2:default 0 ],
   [ a lv2:OutputPort, lv2:ControlPort ;
--- a/helm/dwarf/metadata/manifest.ttl
+++ b/helm/dwarf/metadata/manifest.ttl
@@ -59,2 +59,5 @@
 <urn:helm-bass:mod-dwarf:live-fast:preset-46> a pset:Preset ; lv2:appliesTo <urn:helm-bass:mod-dwarf:live-fast> ; rdfs:seeAlso <presets.ttl> .
 <urn:helm-bass:mod-dwarf:live-fast:preset-47> a pset:Preset ; lv2:appliesTo <urn:helm-bass:mod-dwarf:live-fast> ; rdfs:seeAlso <presets.ttl> .
+
+<urn:helm-bass:mod-dwarf:live-fast#default> a pset:Preset ; lv2:appliesTo <urn:helm-bass:mod-dwarf:live-fast> ;
+    rdfs:label "Default" ; rdfs:seeAlso <default.ttl> .
--- /dev/null
+++ b/helm/dwarf/metadata/default.ttl
@@ -0,0 +1,171 @@
+@prefix lv2: <http://lv2plug.in/ns/lv2core#> .
+@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
+
+<urn:helm-bass:mod-dwarf:live-fast#default> a pset:Preset ; lv2:appliesTo <urn:helm-bass:mod-dwarf:live-fast> ;
+    lv2:port [ lv2:symbol "mode" ; pset:value 3 ],
+        [ lv2:symbol "shift" ; pset:value 0 ],
+        [ lv2:symbol "length" ; pset:value 240 ],
+        [ lv2:symbol "env_amp" ; pset:value 0.5 ],
+        [ lv2:symbol "env_cut" ; pset:value 0 ],
+        [ lv2:symbol "voices" ; pset:value 1 ],
+        [ lv2:symbol "bend" ; pset:value 2 ],
+        [ lv2:symbol "velocity" ; pset:value 0.65 ],
+        [ lv2:symbol "wave1" ; pset:value 4 ],
+        [ lv2:symbol "wave2" ; pset:value 2 ],
+        [ lv2:symbol "osc2" ; pset:value 0.32 ],
+        [ lv2:symbol "tune" ; pset:value 4 ],
+        [ lv2:symbol "octave" ; pset:value 0 ],
+        [ lv2:symbol "sub" ; pset:value 0.15 ],
+        [ lv2:symbol "cross" ; pset:value 0 ],
+        [ lv2:symbol "cut" ; pset:value 74 ],
+        [ lv2:symbol "res" ; pset:value 0.24 ],
+        [ lv2:symbol "sweep" ; pset:value 24 ],
+        [ lv2:symbol "decay" ; pset:value 230 ],
+        [ lv2:symbol "attack" ; pset:value 0 ],
+        [ lv2:symbol "release" ; pset:value 110 ],
+        [ lv2:symbol "space" ; pset:value 0 ],
+        [ lv2:symbol "level" ; pset:value 0.42 ],
+        [ lv2:symbol "fade" ; pset:value 10 ],
+        [ lv2:symbol "direct" ; pset:value 1 ],
+        [ lv2:symbol "blend" ; pset:value 0 ],
+        [ lv2:symbol "osc_1_volume" ; pset:value 0.5477225575 ],
+        [ lv2:symbol "osc_1_transpose" ; pset:value 0 ],
+        [ lv2:symbol "osc_1_tune" ; pset:value 0 ],
+        [ lv2:symbol "osc_1_unison_voices" ; pset:value 1 ],
+        [ lv2:symbol "osc_1_unison_detune" ; pset:value 10 ],
+        [ lv2:symbol "unison_1_harmonize" ; pset:value 0 ],
+        [ lv2:symbol "osc_2_offset" ; pset:value 0 ],
+        [ lv2:symbol "osc_2_unison_voices" ; pset:value 1 ],
+        [ lv2:symbol "osc_2_unison_detune" ; pset:value 10 ],
+        [ lv2:symbol "unison_2_harmonize" ; pset:value 0 ],
+        [ lv2:symbol "sub_waveform" ; pset:value 2 ],
+        [ lv2:symbol "sub_octave" ; pset:value 0 ],
+        [ lv2:symbol "sub_shuffle" ; pset:value 0 ],
+        [ lv2:symbol "noise_volume" ; pset:value 0 ],
+        [ lv2:symbol "osc_feedback_amount" ; pset:value 0 ],
+        [ lv2:symbol "osc_feedback_transpose" ; pset:value 0 ],
+        [ lv2:symbol "osc_feedback_tune" ; pset:value 0 ],
+        [ lv2:symbol "filter_on" ; pset:value 1 ],
+        [ lv2:symbol "filter_drive" ; pset:value 0 ],
+        [ lv2:symbol "keytrack" ; pset:value 0 ],
+        [ lv2:symbol "fil_attack" ; pset:value 0 ],
+        [ lv2:symbol "fil_sustain" ; pset:value 0 ],
+        [ lv2:symbol "fil_release" ; pset:value 2250 ],
+        [ lv2:symbol "amp_decay" ; pset:value 2250 ],
+        [ lv2:symbol "amp_sustain" ; pset:value 1 ],
+        [ lv2:symbol "legato" ; pset:value 0 ],
+        [ lv2:symbol "portamento_type" ; pset:value 0 ],
+        [ lv2:symbol "portamento" ; pset:value 7.8125 ],
+        [ lv2:symbol "distortion_on" ; pset:value 0 ],
+        [ lv2:symbol "distortion_drive" ; pset:value 0 ],
+        [ lv2:symbol "delay_on" ; pset:value 0 ],
+        [ lv2:symbol "delay_frequency" ; pset:value 250 ],
+        [ lv2:symbol "delay_feedback" ; pset:value 0.4 ],
+        [ lv2:symbol "delay_dry_wet" ; pset:value 0.5 ],
+        [ lv2:symbol "reverb_feedback" ; pset:value 0.9 ],
+        [ lv2:symbol "reverb_damping" ; pset:value 0.5 ],
+        [ lv2:symbol "filter_lock" ; pset:value 0 ],
+        [ lv2:symbol "filter_style" ; pset:value 0 ],
+        [ lv2:symbol "filter_shelf" ; pset:value 0 ],
+        [ lv2:symbol "filter_blend" ; pset:value 0 ],
+        [ lv2:symbol "distortion_type" ; pset:value 0 ],
+        [ lv2:symbol "distortion_mix" ; pset:value 1 ],
+        [ lv2:symbol "beats_per_minute" ; pset:value 120 ],
+        [ lv2:symbol "arp_on" ; pset:value 0 ],
+        [ lv2:symbol "arp_pattern" ; pset:value 0 ],
+        [ lv2:symbol "arp_octaves" ; pset:value 2 ],
+        [ lv2:symbol "arp_gate" ; pset:value 0.5 ],
+        [ lv2:symbol "arp_sync" ; pset:value 1 ],
+        [ lv2:symbol "arp_tempo" ; pset:value 9 ],
+        [ lv2:symbol "arp_frequency" ; pset:value 4 ],
+        [ lv2:symbol "stutter_on" ; pset:value 0 ],
+        [ lv2:symbol "stutter_softness" ; pset:value 0.2 ],
+        [ lv2:symbol "stutter_sync" ; pset:value 1 ],
+        [ lv2:symbol "stutter_tempo" ; pset:value 3 ],
+        [ lv2:symbol "stutter_frequency" ; pset:value 8 ],
+        [ lv2:symbol "stutter_resample_sync" ; pset:value 1 ],
+        [ lv2:symbol "stutter_resample_tempo" ; pset:value 7 ],
+        [ lv2:symbol "stutter_resample_frequency" ; pset:value 2 ],
+        [ lv2:symbol "mod_attack" ; pset:value 0 ],
+        [ lv2:symbol "mod_decay" ; pset:value 2250 ],
+        [ lv2:symbol "mod_sustain" ; pset:value 0.5 ],
+        [ lv2:symbol "mod_release" ; pset:value 2250 ],
+        [ lv2:symbol "mono_lfo_1_waveform" ; pset:value 0 ],
+        [ lv2:symbol "mono_lfo_1_amplitude" ; pset:value 1 ],
+        [ lv2:symbol "mono_lfo_1_sync" ; pset:value 1 ],
+        [ lv2:symbol "mono_lfo_1_tempo" ; pset:value 6 ],
+        [ lv2:symbol "mono_lfo_1_frequency" ; pset:value 2 ],
+        [ lv2:symbol "mono_lfo_1_retrigger" ; pset:value 0 ],
+        [ lv2:symbol "mono_lfo_2_waveform" ; pset:value 0 ],
+        [ lv2:symbol "mono_lfo_2_amplitude" ; pset:value 1 ],
+        [ lv2:symbol "mono_lfo_2_sync" ; pset:value 1 ],
+        [ lv2:symbol "mono_lfo_2_tempo" ; pset:value 7 ],
+        [ lv2:symbol "mono_lfo_2_frequency" ; pset:value 2 ],
+        [ lv2:symbol "mono_lfo_2_retrigger" ; pset:value 0 ],
+        [ lv2:symbol "poly_lfo_waveform" ; pset:value 0 ],
+        [ lv2:symbol "poly_lfo_amplitude" ; pset:value 1 ],
+        [ lv2:symbol "poly_lfo_sync" ; pset:value 1 ],
+        [ lv2:symbol "poly_lfo_tempo" ; pset:value 8 ],
+        [ lv2:symbol "poly_lfo_frequency" ; pset:value 2 ],
+        [ lv2:symbol "num_steps" ; pset:value 8 ],
+        [ lv2:symbol "step_smoothing" ; pset:value 0 ],
+        [ lv2:symbol "step_sequencer_retrigger" ; pset:value 1 ],
+        [ lv2:symbol "step_sequencer_sync" ; pset:value 1 ],
+        [ lv2:symbol "step_sequencer_tempo" ; pset:value 9 ],
+        [ lv2:symbol "step_frequency" ; pset:value 4 ],
+        [ lv2:symbol "step_seq_00" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_01" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_02" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_03" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_04" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_05" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_06" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_07" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_08" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_09" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_10" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_11" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_12" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_13" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_14" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_15" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_16" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_17" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_18" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_19" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_20" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_21" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_22" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_23" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_24" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_25" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_26" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_27" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_28" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_29" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_30" ; pset:value 0 ],
+        [ lv2:symbol "step_seq_31" ; pset:value 0 ],
+        [ lv2:symbol "mx_cut_lfo1" ; pset:value 0 ],
+        [ lv2:symbol "mx_cut_lfo2" ; pset:value 0 ],
+        [ lv2:symbol "mx_cut_poly" ; pset:value 0 ],
+        [ lv2:symbol "mx_cut_mod" ; pset:value 0 ],
+        [ lv2:symbol "mx_cut_steps" ; pset:value 0 ],
+        [ lv2:symbol "mx_res_lfo1" ; pset:value 0 ],
+        [ lv2:symbol "mx_res_lfo2" ; pset:value 0 ],
+        [ lv2:symbol "mx_res_poly" ; pset:value 0 ],
+        [ lv2:symbol "mx_res_mod" ; pset:value 0 ],
+        [ lv2:symbol "mx_res_steps" ; pset:value 0 ],
+        [ lv2:symbol "mx_pitch_lfo1" ; pset:value 0 ],
+        [ lv2:symbol "mx_pitch_lfo2" ; pset:value 0 ],
+        [ lv2:symbol "mx_pitch_poly" ; pset:value 0 ],
+        [ lv2:symbol "mx_pitch_mod" ; pset:value 0 ],
+        [ lv2:symbol "mx_pitch_steps" ; pset:value 0 ],
+        [ lv2:symbol "mx_cross_lfo1" ; pset:value 0 ],
+        [ lv2:symbol "mx_cross_lfo2" ; pset:value 0 ],
+        [ lv2:symbol "mx_cross_poly" ; pset:value 0 ],
+        [ lv2:symbol "mx_cross_mod" ; pset:value 0 ],
+        [ lv2:symbol "mx_cross_steps" ; pset:value 0 ],
+        [ lv2:symbol "clock_source" ; pset:value 0 ],
+        [ lv2:symbol "host_bpm" ; pset:value 0 ],
+        [ lv2:symbol "delay_sync" ; pset:value 0 ],
+        [ lv2:symbol "delay_tempo" ; pset:value 9 ] .

Subject: [PATCH] mopo: start TriggerWait without a pending trigger

Voice creation clones a TriggerWait before the first waitTrigger call.
UBSan reports an invalid bool read in the implicit copy constructor.
Initialize both members so the clone starts idle, including when a
trigger arrives before the first value.

--- a/helm/mopo/src/trigger_operators.cpp
+++ b/helm/mopo/src/trigger_operators.cpp
@@ -36,1 +36,2 @@
-  TriggerWait::TriggerWait() : Processor(kNumInputs, 1) { }
+  TriggerWait::TriggerWait() : Processor(kNumInputs, 1),
+      waiting_(false), trigger_value_(0.0) { }

Subject: [PATCH] Helm: free the storage of standalone constants at unload

Router-owned processors are cleaned up by an explicit destroy() call.
The static constants have no owning router. Give just these values
non-copyable owners, constructed in place. Regular processors and
voice clones still share their original port storage.

--- a/helm/mopo/src/value.h
+++ b/helm/mopo/src/value.h
@@ -43,0 +44,12 @@
+  // These constants feed the graph without joining a processor router.
+  // Only the standalone owner frees the port storage at library unload.
+  // Regular processors and their voice clones keep the router lifetime.
+  template<class Base>
+  class StaticValue final : public Base {
+    public:
+      StaticValue(double value) : Base(value) { }
+      StaticValue(const StaticValue&) = delete;
+      StaticValue& operator=(const StaticValue&) = delete;
+      ~StaticValue() override { this->destroy(); }
+  };
+
--- a/helm/mopo/src/utils.h
+++ b/helm/mopo/src/utils.h
@@ -50,9 +50,9 @@
-    const Value value_zero(0.0);
-    const Value value_one(1.0);
-    const Value value_two(2.0);
-    const Value value_half(0.5);
-    const Value value_fifth(0.2);
-    const Value value_tenth(0.1);
-    const Value value_pi(PI);
-    const Value value_2pi(2.0 * PI);
-    const Value value_neg_one(-1.0);
+    const StaticValue<Value> value_zero(0.0);
+    const StaticValue<Value> value_one(1.0);
+    const StaticValue<Value> value_two(2.0);
+    const StaticValue<Value> value_half(0.5);
+    const StaticValue<Value> value_fifth(0.2);
+    const StaticValue<Value> value_tenth(0.1);
+    const StaticValue<Value> value_pi(PI);
+    const StaticValue<Value> value_2pi(2.0 * PI);
+    const StaticValue<Value> value_neg_one(-1.0);
--- a/helm/mopo/src/reverb.cpp
+++ b/helm/mopo/src/reverb.cpp
@@ -27 +27 @@
-    static const Value gain(FIXED_GAIN);
+    static const StaticValue<Value> gain(FIXED_GAIN);
--- a/helm/src/common/helm_common.h
+++ b/helm/src/common/helm_common.h
@@ -194,13 +194,13 @@
-  const mopo::cr::Value synced_freq_ratios[] = {
-    cr::Value(1.0 / 128.0),
-    cr::Value(1.0 / 64.0),
-    cr::Value(1.0 / 32.0),
-    cr::Value(1.0 / 16.0),
-    cr::Value(1.0 / 8.0),
-    cr::Value(1.0 / 4.0),
-    cr::Value(1.0 / 2.0),
-    cr::Value(1.0),
-    cr::Value(2.0),
-    cr::Value(4.0),
-    cr::Value(8.0),
-    cr::Value(16.0),
+  const mopo::StaticValue<cr::Value> synced_freq_ratios[] = {
+    {1.0 / 128.0},
+    {1.0 / 64.0},
+    {1.0 / 32.0},
+    {1.0 / 16.0},
+    {1.0 / 8.0},
+    {1.0 / 4.0},
+    {1.0 / 2.0},
+    {1.0},
+    {2.0},
+    {4.0},
+    {8.0},
+    {16.0},
--- a/helm/src/synthesis/helm_voice_handler.cpp
+++ b/helm/src/synthesis/helm_voice_handler.cpp
@@ -45,3 +45,3 @@
-      cr::Value gain;
-      cr::Value resonance;
-      cr::Value midi_cutoff;
+      StaticValue<cr::Value> gain;
+      StaticValue<cr::Value> resonance;
+      StaticValue<cr::Value> midi_cutoff;
@@ -50,5 +50,5 @@
-    static const cr::Value formant_filter_types[NUM_FORMANTS] = {
-      cr::Value(BiquadFilter::kGainedBandPass),
-      cr::Value(BiquadFilter::kGainedBandPass),
-      cr::Value(BiquadFilter::kGainedBandPass),
-      cr::Value(BiquadFilter::kGainedBandPass)
+    static const StaticValue<cr::Value> formant_filter_types[NUM_FORMANTS] = {
+      {BiquadFilter::kGainedBandPass},
+      {BiquadFilter::kGainedBandPass},
+      {BiquadFilter::kGainedBandPass},
+      {BiquadFilter::kGainedBandPass}
@@ -57,5 +57,5 @@
-    static const Value formant_a_decibels(-4.0f);
-    static const Value formant_e_decibels(-2.0f);
-    static const Value formant_i_decibels(-2.0f);
-    static const Value formant_o_decibels(-4.0f);
-    static const Value formant_u_decibels(-2.0f);
+    static const StaticValue<Value> formant_a_decibels(-4.0f);
+    static const StaticValue<Value> formant_e_decibels(-2.0f);
+    static const StaticValue<Value> formant_i_decibels(-2.0f);
+    static const StaticValue<Value> formant_o_decibels(-4.0f);
+    static const StaticValue<Value> formant_u_decibels(-2.0f);
@@ -64,4 +64,4 @@
-      {cr::Value(24), cr::Value(10), cr::Value(75.7552343327)},
-      {cr::Value(18), cr::Value(12), cr::Value(84.5454706023)},
-      {cr::Value(17), cr::Value(16), cr::Value(100.08500317)},
-      {cr::Value(16), cr::Value(16), cr::Value(101.645729657)},
+      {{24}, {10}, {75.7552343327}},
+      {{18}, {12}, {84.5454706023}},
+      {{17}, {16}, {100.08500317}},
+      {{16}, {16}, {101.645729657}},
@@ -71,4 +71,4 @@
-      {cr::Value(24), cr::Value(10), cr::Value(67.349957715)},
-      {cr::Value(10), cr::Value(12), cr::Value(92.39951181)},
-      {cr::Value(12), cr::Value(16), cr::Value(99.7552343327)},
-      {cr::Value(10), cr::Value(16), cr::Value(103.349957715)},
+      {{24}, {10}, {67.349957715}},
+      {{10}, {12}, {92.39951181}},
+      {{12}, {16}, {99.7552343327}},
+      {{10}, {16}, {103.349957715}},
@@ -78,4 +78,4 @@
-      {cr::Value(24), cr::Value(13), cr::Value(61.7825925179)},
-      {cr::Value(9), cr::Value(12), cr::Value(94.049554095)},
-      {cr::Value(6), cr::Value(16), cr::Value(101.03821678)},
-      {cr::Value(4), cr::Value(16), cr::Value(103.618371471)},
+      {{24}, {13}, {61.7825925179}},
+      {{9}, {12}, {94.049554095}},
+      {{6}, {16}, {101.03821678}},
+      {{4}, {16}, {103.618371471}},
@@ -85,4 +85,4 @@
-      {cr::Value(24), cr::Value(11), cr::Value(67.349957715)},
-      {cr::Value(14), cr::Value(12), cr::Value(79.349957715)},
-      {cr::Value(12), cr::Value(16), cr::Value(99.7552343327)},
-      {cr::Value(12), cr::Value(16), cr::Value(101.03821678)},
+      {{24}, {11}, {67.349957715}},
+      {{14}, {12}, {79.349957715}},
+      {{12}, {16}, {99.7552343327}},
+      {{12}, {16}, {101.03821678}},
@@ -92,4 +92,4 @@
-      {cr::Value(24), cr::Value(11), cr::Value(65.0382167797)},
-      {cr::Value(4), cr::Value(12), cr::Value(74.3695077237)},
-      {cr::Value(7), cr::Value(16), cr::Value(100.408607741)},
-      {cr::Value(10), cr::Value(16), cr::Value(101.645729657)},
+      {{24}, {11}, {65.0382167797}},
+      {{4}, {12}, {74.3695077237}},
+      {{7}, {16}, {100.408607741}},
+      {{10}, {16}, {101.645729657}},
@@ -382 +382 @@
-    static const cr::Value sub_transpose(-2 * NOTES_PER_OCTAVE);
+    static const StaticValue<cr::Value> sub_transpose(-2 * NOTES_PER_OCTAVE);
@@ -577,2 +577,2 @@
-    static const cr::Value min_db(MIN_GAIN_DB);
-    static const cr::Value max_db(MAX_GAIN_DB);
+    static const StaticValue<cr::Value> min_db(MIN_GAIN_DB);
+    static const StaticValue<cr::Value> max_db(MAX_GAIN_DB);
@@ -793 +793 @@
-    static const cr::Value max_midi_invert(1.0 / (MIDI_SIZE - 1));
+    static const StaticValue<cr::Value> max_midi_invert(1.0 / (MIDI_SIZE - 1));
@@ -803 +803 @@
-    static const Value center_adjust(-MIDI_SIZE / 2);
+    static const StaticValue<Value> center_adjust(-MIDI_SIZE / 2);
--- a/helm/src/synthesis/helm_module.cpp
+++ b/helm/src/synthesis/helm_module.cpp
@@ -174,2 +174,2 @@
-    static const Value dotted_ratio(2.0 / 3.0);
-    static const Value triplet_ratio(3.0 / 2.0);
+    static const StaticValue<Value> dotted_ratio(2.0 / 3.0);
+    static const StaticValue<Value> triplet_ratio(3.0 / 2.0);
endef

define HELM_BASS_APPLY_MOD_CHANGES
	$(file >$(@D)/mod.patch,$(HELM_BASS_MOD_CHANGES))
	cd $(@D) && patch --batch --fuzz=0 -p1 < mod.patch
endef
HELM_BASS_POST_PATCH_HOOKS += HELM_BASS_APPLY_MOD_CHANGES

define HELM_BASS_BUILD_CMDS
	$(TARGET_MAKE_ENV) $(MAKE) -j$(PARALLEL_JOBS) -C $(@D)/helm/dwarf all BUILD=build/mod CXX="$(TARGET_CXX)" CXXFLAGS="$(TARGET_CXXFLAGS) -O3 -ffp-contract=off -flto=4 -fno-semantic-interposition" LDFLAGS="$(TARGET_LDFLAGS) -flto=4 -static-libstdc++ -static-libgcc"
endef

define HELM_BASS_INSTALL_TARGET_CMDS
	$(INSTALL) -d $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/modgui
	cp -R $(@D)/helm/dwarf/build/mod/HelmBassLive.lv2/. $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/
	$(INSTALL) -m 0644 $(@D)/helm/dwarf/metadata/FACTORY.txt $(@D)/helm/ui/modgui.ttl $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/
	cp -R $(@D)/helm/ui/generated/. $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/modgui/
	$(INSTALL) -m 0644 $(@D)/helm/ui/panel.css $(@D)/helm/ui/panel.js $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/modgui/
	printf '\n<urn:helm-bass:mod-dwarf:live-fast> rdfs:seeAlso <modgui.ttl> .\n' >> $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/manifest.ttl
	$(INSTALL) -m 0644 $(@D)/COPYING $(@D)/NOTICE.md $(TARGET_DIR)/usr/lib/lv2/HelmBassLiveFast.lv2/
endef

$(eval $(generic-package))
