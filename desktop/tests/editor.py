# SPDX-License-Identifier: GPL-3.0-only
"""Load an LV2 X11 editor on an isolated Xvfb display. Exercise host communication."""
import ctypes as c
from pathlib import Path
import subprocess as sp
import os, sys, time
from PIL import ImageGrab
if not os.environ.get('TEST_XVFB'): raise SystemExit('Run inside a fresh Xvfb with TEST_XVFB=1')
bundle=Path(sys.argv[1]).resolve()
P,S,U,I,F=c.c_void_p,c.c_char_p,c.c_uint32,c.c_int,c.c_float
class Feature(c.Structure):_fields_=[('uri',S),('data',P)]
Send=c.CFUNCTYPE(None,P,U,U,U,P)
Resize=c.CFUNCTYPE(I,P,I,I)
class Size(c.Structure):_fields_=[('data',P),('fn',Resize)]
class Desc(c.Structure):
    _fields_=[('uri',S),('new',c.CFUNCTYPE(P,P,S,S,Send,P,c.POINTER(P),P)),
              ('close',c.CFUNCTYPE(None,P)),('receive',c.CFUNCTYPE(None,P,U,U,U,P)),
              ('extra',c.CFUNCTYPE(P,S))]
class Idle(c.Structure):_fields_=[('idle',c.CFUNCTYPE(I,P))]
log=[]
@Send
def write(_,k,size,fmt,data):
    if size==4 and not fmt:log.append((k,c.cast(data,c.POINTER(F))[0]))
dims=[]
@Resize
def request(_,w,h):
    dims[:]=w,h
    return 0
x=c.CDLL('libX11.so.6')
x.XOpenDisplay.restype=P
x.XCreateSimpleWindow.restype=c.c_ulong
x.XDefaultRootWindow.restype=c.c_ulong
display=P(x.XOpenDisplay(None))
assert display
parent=c.c_ulong(x.XCreateSimpleWindow(display,c.c_ulong(x.XDefaultRootWindow(display)),0,0,840,710,0,0,0))
# Keep the host surface at the origin on this private Xvfb display.
class Options(c.Structure):
    _fields_=[("pi",c.c_ulong*4),("gravity",I*3),("planes",c.c_ulong*2),("save_under",I),("mask",c.c_long*2),("override",I),("rest",c.c_ulong*2)]
attr=Options(override=1)
x.XChangeWindowAttributes(display,parent,1<<9,c.byref(attr))
x.XMapWindow(display,parent)
x.XSync(display,False)
base=b'http://lv2plug.in/ns/extensions/ui#'
resize=Size(None,request)
features=(c.POINTER(Feature)*3)(c.pointer(Feature(base+b'parent',parent.value)),c.pointer(Feature(base+b'resize',c.addressof(resize))),None)
lib=c.CDLL(str(bundle/'editor.so'))
lib.lv2ui_descriptor.restype=c.POINTER(Desc)
d=lib.lv2ui_descriptor(0).contents
assert d.uri.decode() in (bundle/'manifest.ttl').read_text() and not lib.lv2ui_descriptor(1)
widget=P()
import re
uri=re.search(r'<([^>]+)>\s+ui:ui ',(bundle/'manifest.ttl').read_text())[1]
ui=d.new(c.byref(d),uri.encode(),os.fsencode(str(bundle)+'/'),write,None,c.byref(widget),features)
assert ui and widget and dims
idle=Idle.from_address(d.extra(base+b'idleInterface')).idle
def spin(n=9):
    for _ in range(n):
        assert idle(ui)==0
        time.sleep(.012)
spin(18)
name=d.uri.decode().split('/')[-1]
w,h=dims
def image():return ImageGrab.grab(bbox=(0,0,w,h)).convert('RGB')
picture=image()
assert len(picture.getcolors(w*h))>200
Path('build/screens').mkdir(parents=True,exist_ok=True)
picture.save('build/screens/'+name+'.png')
port,px,py,design={'deusva':(3,59,205,448),'shimmer':(12,69,124,444),'zam':(16,69,156,756),
                    'octo':(2,46,45,180),'octost':(2,46,45,180)}[name]
def mouse(*args):
    sp.run(['xdotool',*map(str,args)],check=True)
    spin(4)
mouse('mousemove',round(px*w/design),round(py*w/design))
mouse('mousedown',1)
mouse('mousemove_relative','--',0,-32)
mouse('mouseup',1)
assert log and log[-1][0]==port,(log,name)
assert image().tobytes()!=picture.tobytes()
d.receive(ui,port,4,0,c.byref(F(0)))
spin()
if name=='zam':
    # The original LV2 values are in Hz. Both thumbs may occupy 1400 Hz.
    import math
    def at(hz):return round(145+466*math.log(hz/20)/math.log(700))
    def drag(k,hz,y,x,push=False):
        start=len(log)
        mouse('mousemove',at(hz),y)
        mouse('mousedown',1)
        mouse('mousemove',x,y)
        mouse('mouseup',1)
        assert {p for p,v in log[start:]}==({22,23} if push else {k}),log[start:]
        assert log[-1][0]==k
        return log[-1][1]
    up=drag(22,160,250,at(3200),True)
    assert 3150<up<3250 and log[-2]==(23,math.ceil(up*4/3))
    down=drag(23,log[-2][1],250,at(90),True)
    assert 88<=down<=92 and log[-2]==(22,math.floor(down*3/4))
    before=len(log)
    for k in (22,23):d.receive(ui,k,4,0,c.byref(F(1400)))
    spin()
    assert before==len(log)
    assert drag(22,1400,240,136)==20
    assert 4900<drag(23,1400,250,at(5000))<5100
    print('PASS crossover pushes in both directions, coincident handles and recall',flush=True)
assert Size.from_address(d.extra(base+b'resize')).fn(ui,w+20,h+10)==0
spin()
d.close(ui)
x.XDestroyWindow(display,parent)
x.XCloseDisplay(display)
print('PASS',name,w,h,log[-1],flush=True)
