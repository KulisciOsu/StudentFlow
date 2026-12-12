#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Z .puml vytvoří čitelný UC diagram s přesně vedenými spojnicemi.

Pouze lokální generování: nečte ani nemění GitHub, nepotřebuje Graphviz.
Zdroj .puml obsahuje názvy, výplně/elipsy a vazby; rozložení se upravuje zde.
"""

from pathlib import Path
from html import escape
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "documents" / "INCEPTION" / "StudentFlow_UC.puml"
DEST = ROOT / "documents" / "INCEPTION"
FONT = "DejaVu Sans, Segoe UI, sans-serif"

GROUPS = {
    "common": ["UC12", "UC02", "UC06", "UC07", "UC08", "UC11"],
    "member": ["UC01", "UC03", "UC04", "UC05"],
    "leader": ["UC09", "UC10", "UC13", "UC14"],
}
ALL = [*GROUPS["common"], *GROUPS["member"], *GROUPS["leader"]]
ACTOR_LINKS = {
    "Clen": GROUPS["common"] + GROUPS["member"],
    "Vyucujici": GROUPS["common"],
    "Vedouci": GROUPS["leader"],
}
X_C = 529
R_X, R_Y = 203, 32
Y = {uc: 165 + i*82 for i,uc in enumerate(GROUPS["common"])}
Y.update({uc: 689 + i*82 for i,uc in enumerate(GROUPS["member"])})
Y.update({uc: 1055 + i*82 for i,uc in enumerate(GROUPS["leader"])})


def parse_source():
    source = SRC.read_text(encoding="utf-8")
    if not source.strip().startswith("@startdot") or "@enddot" not in source:
        raise ValueError("Zdroj musí být PlantUML @startdot ... @enddot")
    nodes = {}
    pattern = r'\b(UC\d{2})\s*\[\s*pos="[^"]+",\s*label="(.*?)",\s*fillcolor="(#[A-Fa-f0-9]{6})",\s*color="(#[A-Fa-f0-9]{6})"\]'
    for match in re.finditer(pattern, source, re.S):
        name, label, fill, stroke = match.groups()
        nodes[name] = (" ".join(label.replace("\\n", " ").split()),fill,stroke)
    if set(nodes) != set(ALL):
        raise ValueError("V .puml není všech 14 očekávaných UC; chybí " + str(set(ALL)-set(nodes)))
    relations = set(re.findall(r'\b(Clen|Vyucujici|Vedouci)\s*->\s*(UC\d{2})\b',source))
    expected = {(actor,uc) for actor,ucs in ACTOR_LINKS.items() for uc in ucs}
    if relations != expected or len(relations) != 20 or len(re.findall(r'\bVedouci\s*->\s*Clen\b',source)) != 1:
        raise ValueError("Vazby nesouhlasí s původním UC diagramem.")
    return nodes


def txt(x,y,text,size=18,color="#173553",weight=400,anchor="middle",other=""):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{color}" {other}>{escape(text)}</text>'


def figure(x,cy,name,color):
    """Klasický UML aktér bez monospace znaků a závislosti na glyfech."""
    return (f'<g stroke="{color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6" fill="none">'
            f'<circle cx="{x}" cy="{cy-27}" r="10"/><path d="M{x},{cy-16} L{x},{cy+17} M{x},{cy-5} L{x-17},{cy+9} M{x},{cy-5} L{x+17},{cy+9} M{x},{cy+17} L{x-17},{cy+40} M{x},{cy+17} L{x+17},{cy+40}"/></g>'
            + txt(x,cy+68,name,size=18.5,color=color,weight=500))


def arc(xstart,ystart,ytarget,xentry,side,color):
    lane = 274 if side=="left" else 782
    if side=="left":
        d = f'M{xstart},{ystart} C232,{ystart} 246,{ytarget} {lane},{ytarget} L{xentry},{ytarget}'
    else:
        d = f'M{xstart},{ystart} C835,{ystart} 817,{ytarget} {lane},{ytarget} L{xentry},{ytarget}'
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'


def wrap_title(label):
    """Přesné původní názvy, změna je jen zalomení dlouhé věty."""
    words = label.split()
    if len(label)<=34:
        return [label]
    # Prefer break before conjunction; otherwise minimize longest half
    special = {
      "UC12": ["UC12: Zaregistrovat se", "a přihlásit"],
      "UC02": ["UC02: Přidat komentář", "nebo zpětnou vazbu"],
      "UC03": ["UC03: Přiložit soubor nebo", "výstup práce"],
      "UC05": ["UC05: Spravovat a", "přiřazovat úkoly"],
      "UC06": ["UC06: Zobrazit projekt", "a jeho průběh"],
      "UC09": ["UC09: Zpřístupnit projekt", "vyučujícímu"],
      "UC11": ["UC11: Zobrazit a číst", "oznámení"],
    }
    code=words[0].rstrip(':')
    if code in special and " ".join(special[code]) == label:
        return special[code]
    mid = min(range(2,len(words)), key=lambda k:max(len(' '.join(words[:k])),len(' '.join(words[k:]))))
    return [' '.join(words[:mid]),' '.join(words[mid:])]


def build(nodes,theme):
    dark = theme=="dark"
    outside = "#0D1117" if dark else "#FFFFFF"
    actor_color = "#DAE6F4" if dark else "#24476C"
    inheritance = "#9AB8D5" if dark else "#4C6687"
    parts=[
       '<?xml version="1.0" encoding="UTF-8"?>',
       f'<svg xmlns="http://www.w3.org/2000/svg" width="1060" height="1410" viewBox="0 0 1060 1410" role="img" aria-labelledby="title desc">',
       '<title id="title">StudentFlow – diagram případů užití</title>',
       '<desc id="desc">14 původních případů užití, 3 aktéři, 20 vazeb a generalizace vedoucího týmu z člena týmu.</desc>',
       f'<rect width="1060" height="1410" fill="{outside}"/>',
       '<rect x="297" y="22" width="466" height="1356" rx="13" fill="#E6ECF3" stroke="#A4B5CB" stroke-width="2.4"/>',
       txt(X_C,63,"Systém StudentFlow",size=30,weight=600,color="#1C4568"),
       txt(X_C,105,"Společné pro člena a vyučujícího",size=18,color="#266A92",weight=500),
       txt(X_C,637,"Společné pro člena a vedoucího",size=18,color="#228678",weight=500),
       txt(X_C,1012,"Operace vedoucího týmu",size=18,color="#5868AA",weight=500),
    ]
    # draw all connections before the ellipses, so the geometry ends precisely on the boundary
    for uc in ACTOR_LINKS['Clen']:
        parts.append(arc(149,527,Y[uc],X_C-R_X,'left','#8BAABD'))
    for uc in ACTOR_LINKS['Vyucujici']:
        parts.append(arc(906,341,Y[uc],X_C+R_X,'right','#6DADC5'))
    for uc in ACTOR_LINKS['Vedouci']:
        parts.append(arc(149,1162,Y[uc],X_C-R_X,'left','#8595BF'))
    # generalization arrow points towards member
    parts += [
        f'<path d="M132 1119 V623" stroke="{inheritance}" stroke-width="2.5" fill="none"/>',
        f'<path d="M132 610 L122 627 L142 627 Z" stroke="{inheritance}" stroke-width="2.5" fill="{outside}"/>',
        f'<g transform="translate(100 872) rotate(-90)">{txt(0,0,"je zároveň členem",size=15,color=inheritance)}</g>',
    ]
    # ovals
    for uc in ALL:
        label,fill,outline = nodes[uc]
        yc=Y[uc]
        parts.append(f'<g id="{uc}"><title>{escape(label)}</title><ellipse cx="{X_C}" cy="{yc}" rx="{R_X}" ry="{R_Y}" fill="{fill}" stroke="{outline}" stroke-width="2.2"/>')
        lines=wrap_title(label)
        yy=yc+6 if len(lines)==1 else yc-5
        for idx,line in enumerate(lines):
            parts.append(txt(X_C,yy+idx*22,line,size=18,color="#173553",weight=500))
        parts.append('</g>')
    # stick people rendered after edges: no lines behind figure
    parts.append(figure(132,518,"Člen týmu",actor_color))
    parts.append(figure(132,1153,"Vedoucí týmu",actor_color))
    parts.append(figure(923,332,"Vyučující",actor_color))
    parts.append('</svg>')
    return '\n'.join(parts)+'\n'


def main():
    nodes=parse_source()
    for theme in ['light','dark']:
        svg=build(nodes,theme)
        ET.fromstring(svg)
        dest=DEST/f'StudentFlow_UC_{theme}.svg'
        dest.write_text(svg,encoding='utf-8')
        print(dest)
    print('OK: 14 UC + 20 vazeb + dědičnost rolí.')

if __name__=='__main__':
    try: main()
    except (ValueError, AssertionError) as err:
        print(f'Chyba: {err}',file=sys.stderr)
        raise SystemExit(1)
