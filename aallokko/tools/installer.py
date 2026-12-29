# Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
"""First-time USB installation of Aallokko Dynamics Shaper for MOD Dwarf (Linux)."""
import argparse
import base64
import hashlib
import http.client
import json
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import quote
import zipfile

NAME = "Aallokko Dynamics Shaper"
URI = "urn:plugarikehitys:aallokko-dynamics-shaper"
HOST = "192.168.51.1"
PORTS = {f"b{i}_{k}" for i in range(1,13) for k in ("position", "threshold", "punch", "sustain", "solo", "expand", "range")} | {"spectrum", "trim", "detector", "mono", "reset_peak", "monitor_slot", "monitor_mode"}


def usb_source():
    devices = []
    for dev in Path("/sys/class/net").iterdir():
        try:
            if (dev / "device/../product").read_text().strip() in {"Dwarf Ethernet", "MOD Dwarf"}:
                devices.append(dev.name)
        except OSError:
            continue
    if len(devices) != 1:
        raise RuntimeError("Kytke yksi MOD Dwarf USB-B-kaapelilla Network-tilassa.")
    route, = json.loads(subprocess.check_output(["ip", "-j", "-4", "route", "get", HOST]))
    if route.get("gateway") or route.get("dev") != devices[0] or not route.get("prefsrc"):
        raise RuntimeError("Suora USB-verkkoyhteys Dwarfiin puuttuu.")
    return route["prefsrc"]


def request(path, data=None):
    con = http.client.HTTPConnection(HOST, timeout=100 if data else 10,
                                     source_address=(usb_source(), 0))
    try:
        if data is None:
            con.request("GET", path)
        else:
            boundary = "----AallokkoDynamicsShaper"
            form = (f'--{boundary}\r\nContent-Disposition: form-data; name="package"; '
                    'filename="AallokkoDynamicsShaper.tar.gz"\r\nContent-Type: application/octet-stream\r\n\r\n')
            body = form.encode() + base64.b64encode(data) + f'\r\n--{boundary}--\r\n'.encode()
            con.request("POST", path, body, {"Content-Type": "multipart/form-data; boundary=" + boundary})
        response = con.getresponse()
        if response.status != 200:
            raise RuntimeError(f"{path} HTTP {response.status}")
        return json.loads(response.read())
    finally:
        con.close()


def inventory():
    return {entry["uri"]: entry["name"] for entry in request("/effect/list")}


def verify(guard):
    query = "?uri=" + quote(URI, safe="")
    meta = request("/effect/get" + query)
    uncached = request("/effect/get_non_cached" + query)
    p = meta["ports"]
    gui = meta.get("gui") or {}
    version = (int(meta["minorVersion"]), int(meta["microVersion"]))
    if guard and not ("guard" in {x["symbol"] for x in p["control"]["input"]} and
                      "guard_active" in {x["symbol"] for x in p["control"]["output"]}):
        return False
    return (meta["name"] == NAME and version == ((8,2) if guard else (6,6))
            and len(p["audio"]["input"]) == len(p["audio"]["output"]) == 2
            and PORTS <= {port["symbol"] for port in p["control"]["input"]}
            and {"gr1","shape1","level1","level12","gr12","shape12","peak","in_meter","out_meter"} <= {port["symbol"] for port in p["control"]["output"]}
            and all(gui.get(k) for k in ("iconTemplate", "stylesheet", "javascript"))
            and {URI+"#"+k for k in ("default", "bass", "five", "single", "groove")}
            <= {preset["uri"] for preset in uncached.get("presets", [])})


def install(data, write, guard):
    device = request("/system/info")
    if device.get("platform") != "dwarf" or device.get("bin_compat") != "aarch64-a35":
        raise RuntimeError("Yhdistetty laite ei ole tuettu MOD Dwarf.")
    before = inventory()
    if URI in before:
        print("Tunniste on jo käytössä. Asennusta ei muutettu.")
        if not verify(guard):
            raise RuntimeError("Laitteen versio tai ominaisuudet poikkeavat paketista.")
        print("Laitteen portit, versio, paneeli ja esiasetukset tarkistettu.")
        return
    if NAME.casefold() in {v.casefold() for v in before.values()}:
        raise RuntimeError("Nimi on jo käytössä toisella tunnisteella. Ei muutoksia.")
    if not write:
        print("Aallokko Dynamics Shaper ei ole asennettuna. USB-yhteys toimii.")
        return
    print("Asennetaan Aallokko Dynamics Shaper. Jos yhteys katkeaa, tarkista tila valinnalla --status.", flush=True)
    reply = request("/sdk/install", data)
    if reply.get("ok") is not True or URI not in reply.get("installed", [URI]):
        raise RuntimeError("SDK ei vahvistanut asennusta. Tarkista tila valinnalla --status.")
    for _ in range(6):
        time.sleep(1)
        after = inventory()
        if URI in after and before.keys() <= after.keys() and verify(guard):
            print("Aallokko Dynamics Shaper on asennettu. Päivitä MOD-editorin näkymä.")
            return
    raise RuntimeError("Asennusta ei voitu varmistaa. Tarkista tila valinnalla --status.")


def main():
    parser = argparse.ArgumentParser(description="Aallokko Dynamics Shaper 0.3.3, MOD Dwarf")
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--check", action="store_true", help="Tarkista paketti paikallisesti (oletus).")
    options.add_argument("--status", action="store_true", help="Tarkista USB-yhteys ja asennuksen tila.")
    options.add_argument("--install", action="store_true", help="Asenna vain puuttuva plugari.")
    args = parser.parse_args()
    with zipfile.ZipFile(sys.argv[0]) as z:
        guard = "guard" in z.namelist()
        data = z.read("bundle.tar.gz")
        if hashlib.sha256(data).hexdigest() != z.read("SHA256").decode():
            raise RuntimeError("Paketin tarkistussumma ei täsmää.")
    print("Aallokko Dynamics Shaper 0.3.3, Dwarf. Paketti OK.", flush=True)
    if args.status or args.install:
        install(data, args.install, guard)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError, zipfile.BadZipFile,
            subprocess.CalledProcessError, http.client.HTTPException) as error:
        sys.exit(str(error))
