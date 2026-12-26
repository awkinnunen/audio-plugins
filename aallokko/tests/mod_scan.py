# Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
"""Read the actual unpacked ARM bundle through a native MOD metadata scanner."""
import json
from pathlib import Path
from modtools import utils
schema = json.loads(Path('build/schema.json').read_text())
utils.init()
try:
    uri=schema['uri']
    meta=utils.get_plugin_info(uri)
    other=utils.get_non_cached_plugin_info(uri)
    essential=utils.get_plugin_info_essentials(uri)
    Path('build/mod-info.json').write_text(json.dumps(meta))
    Path('build/mod-presets.json').write_text(json.dumps(other))
    expected=(8,0)
    assert schema['keys'][247:]==['guard','guard_active']
    assert meta['name']=='Aallokko Dynamics Shaper' and (meta['minorVersion'],meta['microVersion'])==expected
    assert {p['uri'] for p in other['presets']}=={uri+'#'+k for k in schema['presets']}
    assert set(essential['monitoredOutputs'])=={p['symbol'] for p in schema['outputs'] if not p['symbol'].startswith(('fft','post'))}
    assert len(meta['ports']['audio']['input'])==len(meta['ports']['audio']['output'])==2
    assert not meta['ports']['midi']['input']
    # Spectrum frames carry live display data. Saving them as parameters breaks Starless 19.
    assert not meta['parameters'] and not essential['parameters']
    ttl = (Path(meta['binary']).parent / 'aallokko.ttl').read_text()
    frame = '<'+uri+'#spectrumFrame>'
    assert 'patch:readable '+frame in ttl and frame+' a rdf:Property' in ttl
    assert 'rdfs:range atom:Vector' in ttl
    assert all(meta['gui'][key] for key in ['iconTemplate','stylesheet','javascript','screenshot','thumbnail'])
    print('PASS MOD metadata scan,',meta['category'],len(essential['monitoredOutputs']),'meter outputs, 6 presets and stereo ports')
finally:
    utils.cleanup()
