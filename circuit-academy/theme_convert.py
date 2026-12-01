"""One-off: map the old dark palette to the ivory blueprint palette (kept for the record)."""
import re, sys, pathlib
HEX = {
 '#0F1724':'#FBFAF5','#0C131D':'#F5F3EB','#14202F':'#F7F5EF','#0C121B':'#F7F5EF','#080B10':'#F7F5EF','#0A0F16':'#FBFAF5','#0A1018':'#F1EEE5','#0A1119':'#F7F5EF','#12324a':'#EEECE3',
 '#A5F3FC':'#1F518F','#FCD34D':'#9A5A1E','#FCA5A5':'#B23A2E','#5EEAD4':'#2E9E83','#22D3EE':'#2865B8','#4ADDF2':'#3A78CC','#A78BFA':'#D98B45','#8FA3B8':'#A8A294',
 '#06222A':'#FFFFFF','#05222A':'#FFFFFF','#06121a':'#FFFFFF','#052e1f':'#FFFFFF','#E7EDF5':'#242424','#A2B0C2':'#77766F','#6E7D92':'#9A988F','#C9D3E0':'#4D4C47','#cbd5e1':'#FFFFFF',
 '#334155':'#D6D2C5','#2A3546':'#DEDACE','#243042':'#E3DFD4','#1E2A3B':'#E6E3D8','#1C283A':'#EAE7DD','#1B2B42':'#E6E3D8','#1A2738':'#E6E3D8','#172131':'#F1EFE7','#141D2B':'#F3F1E9','#121A25':'#FBFAF6',
 '#F59E0B':'#D98B45','#EF4444':'#C8483A','#34D399':'#2E9E6B','#14B8A6':'#2E9E83','#FCD9A0':'#8A4F17','#A7F3D0':'#1E6B48','#07251c':'#EEF6F0',
 '#7C8DA3':'#8C8A80','#64748B':'#9A988F','#F87171':'#C8483A','#1F2933':'#F1EEE5','#3B82F6':'#4A7FC8',
}
RGBA = [
 (r'rgba\(34,\s*211,\s*238,\s*([.\d]+)\)', lambda a: f'rgba(40,101,184,{round(float(a)*0.85,3)})'),
 (r'rgba\(20,\s*184,\s*166,\s*([.\d]+)\)', lambda a: f'rgba(46,158,131,{a})'),
 (r'rgba\(52,\s*211,\s*153,\s*([.\d]+)\)', lambda a: f'rgba(46,158,107,{a})'),
 (r'rgba\(245,\s*158,\s*11,\s*([.\d]+)\)', lambda a: f'rgba(217,139,69,{a})'),
 (r'rgba\(239,\s*68,\s*68,\s*([.\d]+)\)', lambda a: f'rgba(200,72,58,{a})'),
 (r'rgba\(167,\s*139,\s*250,\s*([.\d]+)\)', lambda a: f'rgba(217,139,69,{a})'),
 (r'rgba\(148,\s*163,\s*184,\s*([.\d]+)\)', lambda a: f'rgba(36,36,36,{round(float(a)*0.85,3)})'),
 (r'rgba\(231,\s*237,\s*245,\s*([.\d]+)\)', lambda a: f'rgba(36,36,36,{a})'),
 (r'rgba\((?:14,20,30|18,26,37|10,15,22|9,13,18|15,42,53),\s*([.\d]+)\)', lambda a: f'rgba(251,250,245,{max(0.9,float(a))})'),
 (r'rgba\(3,\s*6,\s*10,\s*([.\d]+)\)', lambda a: 'rgba(52,48,38,.26)'),
 (r'rgba\(0,\s*0,\s*0,\s*([.\d]+)\)', lambda a: f'rgba(70,58,36,{round(float(a)*0.3,3)})'),
 (r'rgba\(255,\s*255,\s*255,\s*\.06\)', lambda a: 'rgba(255,255,255,.55)'),
]
def conv(s):
    for k, v in HEX.items(): s = re.sub(re.escape(k) + r'(?![0-9A-Fa-f])', v, s, flags=re.I)
    for pat, f in RGBA: s = re.sub(pat, lambda m: f(m.group(1)) if m.groups() else f(None), s)
    return s
for fn in sys.argv[1:]:
    p = pathlib.Path(fn); p.write_text(conv(p.read_text(encoding='utf-8')), encoding='utf-8'); print('converted', fn)
