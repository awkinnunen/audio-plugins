"""First-time USB installation of Luode EQ for MOD Dwarf (Linux)."""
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

NAME = "Luode EQ"
URI = "urn:plugarikehitys:luode-eq-stereo"
HOST = "192.168.51.1"
PORTS = {f"b{i}_speed" for i in range(1,13)} | {"b12_position", "b12_on", "b1_auto", "b3_sensitivity", "b6_auto", "b1_shape", "b2_target", "b3_freq", "b4_threshold", "b5_range", "b6_dyn", "hp_on", "lp_res", "level", "spectrum"}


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
            boundary = "----LuodeEQ"
            form = (f'--{boundary}\r\nContent-Disposition: form-data; name="package"; '
                    'filename="LuodeEQ.tar.gz"\r\nContent-Type: application/octet-stream\r\n\r\n')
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


def verify():
    query = "?uri=" + quote(URI, safe="")
    meta = request("/effect/get" + query)
    uncached = request("/effect/get_non_cached" + query)
    p = meta["ports"]
    gui = meta.get("gui") or {}
    return (meta["name"] == NAME and int(meta["minorVersion"]) == 16 and int(meta["microVersion"]) == 12
            and len(p["audio"]["input"]) == len(p["audio"]["output"]) == 2
            and PORTS <= {port["symbol"] for port in p["control"]["input"]}
            and {"fast1","slow1","ref6","fft0","fft29","post0","post29","fft_20hz","post_20hz"} <= {port["symbol"] for port in p["control"]["output"]}
            and all(gui.get(k) for k in ("iconTemplate", "stylesheet", "javascript"))
            and {URI+"#"+k for k in ("fretless", "space", "edge")}
            <= {preset["uri"] for preset in uncached.get("presets", [])})


def install(data, write):
    device = request("/system/info")
    if device.get("platform") != "dwarf" or device.get("bin_compat") != "aarch64-a35":
        raise RuntimeError("Yhdistetty laite ei ole tuettu MOD Dwarf.")
    before = inventory()
    if URI in before:
        print("Tunniste on jo käytössä. Asennusta ei muutettu.")
        if not verify():
            raise RuntimeError("Laitteen versio tai ominaisuudet poikkeavat paketista.")
        print("Laitteen portit, versio, paneeli ja esiasetukset tarkistettu.")
        return
    if NAME.casefold() in {v.casefold() for v in before.values()}:
        raise RuntimeError("Nimi on jo käytössä toisella tunnisteella. Ei muutoksia.")
    if not write:
        print("Luode EQ ei ole asennettuna. USB-yhteys toimii.")
        return
    print("Asennetaan Luode EQ. Jos yhteys katkeaa, tarkista tila valinnalla --status.", flush=True)
    reply = request("/sdk/install", data)
    if reply.get("ok") is not True or URI not in reply.get("installed", [URI]):
        raise RuntimeError("SDK ei vahvistanut asennusta. Tarkista tila valinnalla --status.")
    for _ in range(6):
        time.sleep(1)
        after = inventory()
        if URI in after and before.keys() <= after.keys() and verify():
            print("Luode EQ on asennettu. Päivitä MOD-editorin näkymä.")
            return
    raise RuntimeError("Asennusta ei voitu varmistaa. Tarkista tila valinnalla --status.")


def main():
    parser = argparse.ArgumentParser(description="Luode EQ 0.9.4, MOD Dwarf")
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--check", action="store_true", help="Tarkista paketti paikallisesti (oletus).")
    options.add_argument("--status", action="store_true", help="Tarkista USB-yhteys ja asennuksen tila.")
    options.add_argument("--install", action="store_true", help="Asenna vain puuttuva plugari.")
    args = parser.parse_args()
    with zipfile.ZipFile(sys.argv[0]) as z:
        data = z.read("bundle.tar.gz")
        if hashlib.sha256(data).hexdigest() != z.read("SHA256").decode():
            raise RuntimeError("Paketin tarkistussumma ei täsmää.")
    print("Luode EQ 0.9.4, Dwarf. Paketti OK.", flush=True)
    if args.status or args.install:
        install(data, args.install)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError, zipfile.BadZipFile,
            subprocess.CalledProcessError, http.client.HTTPException) as error:
        sys.exit(str(error))
