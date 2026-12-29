# SPDX-License-Identifier: GPL-2.0-or-later
cmake_minimum_required(VERSION 3.20)
project(LuodeEQ VERSION 0.9.4 LANGUAGES C CXX)
set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_C_VISIBILITY_PRESET hidden)
set(CMAKE_CXX_VISIBILITY_PRESET hidden)
set(CMAKE_VISIBILITY_INLINES_HIDDEN ON)
add_compile_options(-ffunction-sections -fdata-sections)
add_link_options(-Wl,--gc-sections)
set(root "${CMAKE_CURRENT_SOURCE_DIR}/..")
set(DPF_DIR "${root}/dpf" CACHE PATH "DPF checkout with Pugl")
if(EXISTS "${DPF_DIR}/dgl/src/pugl-upstream/include/pugl/pugl.h")
  add_subdirectory("${DPF_DIR}" dpf)
else()
  include(FetchContent)
  FetchContent_Declare(dpf GIT_REPOSITORY https://github.com/DISTRHO/DPF.git
    GIT_TAG 95ca137d46fae634b70e5d6f2c62ace6de6e9323
    GIT_SUBMODULES dgl/src/pugl-upstream)
  FetchContent_MakeAvailable(dpf)
  set(DPF_DIR "${dpf_SOURCE_DIR}")
endif()
file(WRITE "${CMAKE_BINARY_DIR}/dpf-dir" "${DPF_DIR}")
find_package(Python3 REQUIRED COMPONENTS Interpreter)
find_package(PkgConfig REQUIRED)
pkg_check_modules(DRAW REQUIRED IMPORTED_TARGET cairo x11)
add_custom_command(OUTPUT "${CMAKE_BINARY_DIR}/Mark.inc" "${CMAKE_BINARY_DIR}/Schema.hpp" "${CMAKE_BINARY_DIR}/editor.ttl"
  COMMAND "${Python3_EXECUTABLE}" -B "${CMAKE_CURRENT_SOURCE_DIR}/schema.py" "${CMAKE_BINARY_DIR}"
  DEPENDS schema.py "${root}/gui/mark.svg" "${root}/build/schema.json" VERBATIM)
add_custom_target(schema DEPENDS "${CMAKE_BINARY_DIR}/Schema.hpp" "${CMAKE_BINARY_DIR}/editor.ttl")
dpf_add_plugin(LuodeEQ TARGETS vst3 UI_TYPE cairo NO_SHARED_RESOURCES
   FILES_DSP Processor.cpp core.c FILES_UI VstUI.cpp)
target_include_directories(LuodeEQ PUBLIC "." "${root}/include" "${root}/src" "${CMAKE_BINARY_DIR}")
add_library(editor MODULE Lv2UI.cpp)
add_library(luode MODULE "${root}/src/plugin.c")
foreach(t editor luode)
  target_include_directories(${t} PRIVATE "." "${root}/include" "${root}/src" "${CMAKE_BINARY_DIR}")
  set_target_properties(${t} PROPERTIES PREFIX "")
  target_link_options(${t} PRIVATE -Wl,--no-undefined,-z,now,-z,relro)
endforeach()
foreach(t editor luode LuodeEQ-dsp LuodeEQ-ui)
  add_dependencies(${t} schema)
  target_compile_options(${t} PRIVATE -Wall -Wextra -fno-math-errno -ffp-contract=off)
endforeach()
target_link_libraries(luode PRIVATE m)
target_link_libraries(editor PRIVATE PkgConfig::DRAW)

# Do not embed the build machine's directory names in DPF assertions.
get_filename_component(project_dir "${root}" ABSOLUTE)
get_filename_component(framework_dir "${DPF_DIR}" ABSOLUTE)
foreach(t editor luode LuodeEQ-dsp LuodeEQ-ui LuodeEQ-vst3 dgl-cairo)
  target_compile_options(${t} PRIVATE
    "-ffile-prefix-map=${project_dir}=."
    "-ffile-prefix-map=${framework_dir}=dpf")
endforeach()
# The embedded MOD build keeps the original 31-band analyser.
foreach(t luode LuodeEQ-dsp)
  target_compile_definitions(${t} PRIVATE LUODE_DETAIL MOD_ASYNC_SCOPE)
endforeach()
find_package(Threads REQUIRED)
target_link_libraries(luode PRIVATE Threads::Threads)
target_link_libraries(LuodeEQ-vst3 PRIVATE Threads::Threads)

# Only the C LV2 module links here. The X11 editor and VST3 use C++.
# Keep pthread symbols compatible with the original Linux LV2 release.
if(DEFINED ENV{LV2_GLIBC} AND NOT "$ENV{LV2_GLIBC}" STREQUAL "")
  set(zig "$ENV{ZIG}")
  if(NOT zig)
    set(zig zig)
  endif()
  set(CMAKE_C_CREATE_SHARED_MODULE
      "\"${zig}\" cc -target x86_64-linux-gnu.$ENV{LV2_GLIBC} -mcpu=baseline -shared -pthread <LINK_FLAGS> -o <TARGET> <OBJECTS> <LINK_LIBRARIES>")
endif()
