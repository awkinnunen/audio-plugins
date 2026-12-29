"""Exercise the packaged installer against an in-memory MOD SDK double. No network."""
import base64
import contextlib
import io
import json
from pathlib import Path
from unittest.mock import patch
import zipfile

archive = Path("dist/Luode-EQ-0.9.4-Dwarf.pyz")
with zipfile.ZipFile(archive) as z:
    data = z.read('bundle.tar.gz')
    assert data == Path(str(archive)[:-4]+'.tar.gz').read_bytes()
    code = {"__name__":"test"}
    exec(z.read('__main__.py'),code)
uri = code['URI']
state = {"platform":"dwarf", "bin_compat":"aarch64-a35"}
stock = {"uri":"urn:other", "name":"Other"}
installed = {"uri":uri,"name":code['NAME']}
current = [stock]
writes = []

class FakeUSB:
    status = 200
    def __init__(self, host, timeout, source_address):
        assert host == "192.168.51.1" and source_address == ("192.168.51.2",0)
    def request(self, method, path, body=None, headers=None):
        if method == 'POST':
            assert path == "/sdk/install" and not writes
            boundary = headers["Content-Type"].split("boundary=")[1].encode()
            head, contents = body.split(b'\r\n\r\n')
            assert head.startswith(b'--'+boundary) and b'name="package"' in head
            package, end = contents.split(b'\r\n',1)
            assert end == b'--'+boundary+b'--\r\n' and base64.b64decode(package)==data
            current.append(installed)
            writes.append(path)
            self.payload = {"ok":True,"installed":[uri]}
        elif path == "/system/info":
            self.payload = state
        elif path == "/effect/list":
            self.payload = current
        elif path.startswith('/effect/get?uri='):
            self.payload = dict(installed, minorVersion=16, microVersion=12,
                                gui=dict(iconTemplate=True,stylesheet=True,javascript=True),
                                ports={"audio":{"input":[{},{}],"output":[{},{}]},
                                       "control":{"input":[{"symbol":k} for k in code["PORTS"]],
                                                  "output":[{"symbol":k} for k in ["fast1","slow1","ref6","fft0","fft29","post0","post29","fft_20hz","post_20hz"]]}})
        elif path.startswith('/effect/get_non_cached?uri='):
            self.payload = {"presets":[{"uri":uri+"#"+k} for k in ["fretless","space","edge"]]}
        else:
            raise AssertionError(path)
    def getresponse(self):
        return self
    def read(self):
        return json.dumps(self.payload).encode()
    def close(self):
        pass

def blocked():
    try:
        code['install'](data,True)
    except RuntimeError:
        return
    raise AssertionError("Should have blocked installation")

# USB descriptors differ between firmware versions. The route and
# the hardware identity still have to match before any SDK operation.
for product in ("Dwarf Ethernet", "MOD Dwarf", "Other"):
    route = json.dumps([dict(dev="usb0",prefsrc="192.168.51.92")]).encode()
    with patch.object(Path, "iterdir", return_value=[Path("usb0")]), \
         patch.object(Path, "read_text", return_value=product+"\n"), \
         patch("subprocess.check_output", return_value=route):
        if product=="Other":
            try:
                code["usb_source"]()
            except RuntimeError:
                continue
            raise AssertionError("Unexpected USB product")
        assert code["usb_source"]()=="192.168.51.92"

code['usb_source'] = lambda: "192.168.51.2"
with patch('http.client.HTTPConnection',FakeUSB), patch('time.sleep'), contextlib.redirect_stdout(io.StringIO()):
    state["platform"] = 'other'
    blocked()
    state["platform"] = 'dwarf'
    current.append(dict(stock,name=code["NAME"]))
    blocked()
    current.pop()
    code['install'](data,False)
    assert not writes
    code['install'](data,True)
    code['install'](data,True)
    assert len(writes)==1 and current == [stock,installed]
print('PASS USB installer simulation, package bytes, model and collision checks, no duplicate write')
