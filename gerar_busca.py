# -*- coding: utf-8 -*-
"""Gera índices estáticos de busca em _tema/busca/ (isolados por matéria e por período).

Regra de isolamento comercial:
  - Cada matéria tem seu próprio arquivo _tema/busca/<chave>.json (usado pelo _tema/abas.js).
  - Cada período tem seu próprio arquivo _tema/busca/p<N>.json (hoje p4.json, contendo APENAS as
    matérias do 4º período). Quando o 5º período existir, ganhará p5.json separado — quem acessa
    um período nunca enxerga conteúdo de outro período na busca.
"""
import html as html_mod
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_tema" / "busca"


def sem_markdown(s):
    """Cadernos do motor novo (montar_caderno) escrevem os parágrafos em Markdown: tira títulos, negrito e tabelas."""
    s = str(s or "")
    s = re.sub(r"^\s*\|?\s*:?-{3,}.*$", " ", s, flags=re.M)  # linha |---|---| da tabela
    s = re.sub(r"^\s*#{1,6}\s+", "", s, flags=re.M)          # ## título
    s = re.sub(r"^\s*(?:[-*]|\d+\.)\s+", "", s, flags=re.M)  # marcadores de lista
    s = s.replace("**", "").replace("|", " ")
    return s


def limpar(s):
    s = re.sub(r"<(?:script|style|svg)[^>]*>.*?</(?:script|style|svg)>", " ", str(s or ""), flags=re.I | re.S)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html_mod.unescape(s)).strip()


def materias_hub():
    s = (ROOT / "index.html").read_text(encoding="utf-8")
    bloco = s[s.index("const SUBJECTS"):s.index("const TICK")]
    out = []
    for m in re.finditer(r'(\w+)\s*:\s*\{(.*?)\n\s*\}', bloco, re.S):
        k, corpo = m.group(1), m.group(2)
        nome = re.search(r'name\s*:\s*"([^"]+)"', corpo)
        href = re.search(r'href\s*:\s*"([^"]+)"', corpo)
        desc = re.search(r'desc\s*:\s*"([^"]+)"', corpo)
        tags = re.findall(r'"([^"]+)"', (re.search(r'tags\s*:\s*\[([^\]]*)\]', corpo) or [None, ""])[1]) if re.search(r'tags\s*:\s*\[', corpo) else []
        per = re.search(r'periodo\s*:\s*(\d+)', corpo)
        if nome and href:
            out.append({"k": k, "nome": nome.group(1), "href": href.group(1), "desc": desc.group(1) if desc else "", "tags": tags, "periodo": int(per.group(1)) if per else 4})
    return out


def extrair_json_bruto(doc, inicio):
    """Extrai um objeto/lista JSON balanceado a partir de uma posição no documento."""
    prof = 0
    em_str = False
    esc = False
    aberto = None
    for i in range(inicio, len(doc)):
        ch = doc[i]
        if em_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                em_str = False
            continue
        if ch == '"':
            em_str = True
        elif ch in "{[":
            if aberto is None:
                aberto = i
            prof += 1
        elif ch in "}]":
            prof -= 1
            if prof == 0 and aberto is not None:
                return doc[aberto:i + 1]
    return None


def extrair_segmentos(m):
    arq = ROOT / m["href"]
    if not arq.exists():
        return []
    k = m["k"]
    segs = []

    # 1) Patologia: aulas em aulas/*.html (panes HTML, app-data JSON em aula2 e tópicos JS em pratica1)
    pasta_aulas = arq.parent / "aulas"
    if k == "pato" and pasta_aulas.is_dir():
        for a in sorted(pasta_aulas.glob("*.html")):
            if not re.match(r"^(aula|tgi|pratica)\d+\.html$", a.name):
                continue
            doc = a.read_text(encoding="utf-8", errors="ignore")
            aula_k = a.stem
            tit_a = limpar((re.search(r"<h1[^>]*>(.*?)</h1>", doc, re.S) or [None, aula_k])[1])[:80]
            if not tit_a or tit_a == aula_k:
                tit_a = limpar((re.search(r"<title[^>]*>(.*?)</title>", doc, re.S) or [None, aula_k])[1])[:80]
            achou = False
            # 1a) Aula montada por <script id="app-data"> (ex.: aula2.html)
            dj_a = re.search(r'<script[^>]*id="app-data"[^>]*>(.*?)</script>', doc, re.S)
            if dj_a:
                try:
                    data_a = json.loads(dj_a.group(1))
                    for sg in data_a.get("segments", []):
                        sid = str(sg.get("id", ""))
                        if not sid or sid in ("capa", "home", "quiz", "arena", "apendice"):
                            continue
                        t = limpar(sg.get("title", sid))
                        tx = limpar(sg.get("content", ""))[:2400]
                        if len(tx) > 40:
                            segs.append({"id": f"{aula_k}/{sid}", "aula": tit_a, "titulo": t, "texto": tx})
                            achou = True
                except Exception:
                    pass
            # 1b) Prática montada por array JS de tópicos ({id:'1.1',t:'...',html:`...`})
            if not achou and aula_k.startswith("pratica"):
                ts = list(re.finditer(r"\{id:'(\d+\.\d+)',\s*t:'([^']+)'", doc))
                for idx_t, mt in enumerate(ts):
                    fim = ts[idx_t + 1].start() if idx_t + 1 < len(ts) else doc.find("</script>", mt.start())
                    bloco_t = doc[mt.start():fim]
                    hm = re.search(r"html:`(.*?)`", bloco_t, re.S)
                    fcm = re.search(r"fc:'((?:\\.|[^'])*)'", bloco_t, re.S)
                    corpo_t = (fcm.group(1) if fcm else "") + " " + (hm.group(1) if hm else "")
                    tx = limpar(corpo_t)[:2400]
                    if len(tx) > 30:
                        sid = "t_" + mt.group(1).replace(".", "_")
                        segs.append({"id": f"{aula_k}/{sid}", "aula": tit_a, "titulo": limpar(mt.group(2)), "texto": tx})
                        achou = True
            # 1c) Aulas padrão com <section class="pane" id="...">
            if not achou:
                for p in re.finditer(r'<section class="pane" id="([\w-]+)"[^>]*>(.*?)</section>', doc, re.S):
                    sid, corpo = p.group(1), p.group(2)
                    if sid in ("capa", "home", "quiz", "arena", "apendice"):
                        continue
                    t = limpar((re.search(r"<h[12][^>]*>(.*?)</h[12]>", corpo, re.S) or [None, sid])[1])
                    tx = limpar(corpo)[:2400]
                    if len(tx) > 40:
                        segs.append({"id": f"{aula_k}/{sid}", "aula": tit_a, "titulo": t, "texto": tx})
        return segs

    doc = arq.read_text(encoding="utf-8", errors="ignore")

    # 1.5) Português (LPII): const MODS=[...]
    if k == "port":
        mi = re.search(r"\bconst\s+MODS\s*=\s*\[", doc)
        if mi:
            fim_mods = doc.find("/* =====", mi.end())
            bloco_mods = doc[mi.end():fim_mods if fim_mods > 0 else len(doc)]
            mod_matches = list(re.finditer(r"\{id:'([\w-]+)',\s*n:'(\d+)',\s*nome:'([^']+)'", bloco_mods))
            for idx_m, mm in enumerate(mod_matches):
                mid, mnum, mnome = mm.group(1), mm.group(2), mm.group(3)
                fim_m = mod_matches[idx_m + 1].start() if idx_m + 1 < len(mod_matches) else len(bloco_mods)
                sub = bloco_mods[mm.start():fim_m]
                al = f"Aula {mnum} · {mnome}"
                for idx_s, sm in enumerate(re.finditer(r"\{t:'((?:\\.|[^'])*)',\s*h:`(.*?)`", sub, re.S)):
                    st = limpar(sm.group(1).replace("\\'", "'"))
                    tx = limpar(sm.group(2))[:2400]
                    if len(tx) > 30:
                        segs.append({"id": f"#{mid}:{idx_s}", "aula": al, "titulo": st, "texto": tx})
            if segs:
                return segs

    # 1.6) DIC IV: blocos D.register({ id:N, title:'...', sections:[...] })
    if k == "dic":
        regs = list(re.finditer(r"\bD\.register\(\s*\{", doc))
        for idx_r, rm in enumerate(regs):
            fim_r = regs[idx_r + 1].start() if idx_r + 1 < len(regs) else len(doc)
            bloco_c = doc[rm.start():fim_r]
            cid_m = re.search(r"\bid\s*:\s*(\d+)", bloco_c)
            ctit_m = re.search(r"\btitle\s*:\s*'((?:\\.|[^'])*)'", bloco_c)
            if not cid_m:
                continue
            cid = int(cid_m.group(1))
            ctit = limpar((ctit_m.group(1) if ctit_m else f"Leito {cid}").replace("\\'", "'"))
            al = f"Leito {cid:02d} · {ctit}" if cid <= 10 else ctit
            sec_i = bloco_c.find("sections:[")
            if sec_i >= 0:
                sub_s = bloco_c[sec_i:]
                sec_ms = list(re.finditer(r"\{id:'([\w-]+)',\s*title:'((?:\\.|[^'])*)'", sub_s))
                for idx_s, sm in enumerate(sec_ms):
                    sid_s = sm.group(1)
                    stit = limpar(sm.group(2).replace("\\'", "'"))
                    fim_s = sec_ms[idx_s + 1].start() if idx_s + 1 < len(sec_ms) else len(sub_s)
                    seg_b = sub_s[sm.start():fim_s]
                    # remove bloco questions:[...] para indexar o texto explicativo
                    qi = seg_b.find("questions:[")
                    if qi >= 0:
                        seg_b = seg_b[:qi]
                    partes_s = re.findall(r"`(.*?)`", seg_b, re.S)
                    raw_tx = " ".join(partes_s)
                    # preserva textos dentro de helpers ${D.pearl('...')} e remove chamadas JS
                    raw_tx = re.sub(r"\$\{D\.\w+\((.*?)\)\}", r" \1 ", raw_tx, flags=re.S)
                    raw_tx = re.sub(r"\$\{[^}]*\}", " ", raw_tx)
                    tx = limpar(raw_tx)[:2400]
                    if len(tx) > 30:
                        segs.append({"id": f"#caso{cid}/{sid_s}", "aula": al, "titulo": stit, "texto": tx})
            else:
                vig_m = re.search(r"vignette\s*:\s*`(.*?)`", bloco_c, re.S)
                tx = limpar(vig_m.group(1) if vig_m else "")[:2400]
                if len(tx) > 30:
                    segs.append({"id": f"#caso{cid}", "aula": al, "titulo": ctit, "texto": tx})
        if segs:
            return segs

    # 2) Cadernos com <script id="dataset|app-data" type="application/json"> (lab, img, prev, huma, port)
    dj = re.search(r'<script[^>]*id="(?:dataset|app-data)"[^>]*>(.*?)</script>', doc, re.S)
    if dj:
        try:
            data = json.loads(dj.group(1))
            for l in data.get("lessons", []):
                al = f"Aula {l.get('number', '')} · {l.get('title', '')}".strip(" ·")
                for s in l.get("sections", []):
                    pars = s.get("paragraphs") or []
                    partes = [s.get("body", ""), "\n".join(pars), "\n".join(s.get("keys") or []), s.get("trap", "") or ""]
                    tx = limpar(sem_markdown("\n".join(str(x) for x in partes if x)))[:2400]
                    if len(tx) > 30:
                        segs.append({"id": f"#{l['id']}/{s['id']}", "aula": al, "titulo": s.get("title", ""), "texto": tx})
            if segs:
                return segs
        except Exception:
            pass

    # 3) Masters com `const DATA = {"modules": [...]}` (Microbiologia, Semiologia)
    dm = re.search(r'\bconst\s+DATA\s*=\s*\{', doc)
    if dm:
        bruto = extrair_json_bruto(doc, dm.end() - 1)
        if bruto:
            try:
                data = json.loads(bruto)
                for mod in data.get("modules", []):
                    al = f"Aula {mod.get('num', '')} · {mod.get('nome', '')}".strip(" ·")
                    for s in mod.get("segs", []):
                        tx = limpar(s.get("html", ""))[:2400]
                        if len(tx) > 30:
                            segs.append({"id": f"#{mod['id']}/{s['id']}", "aula": al, "titulo": s.get("titulo", ""), "texto": tx})
                if segs:
                    return segs
            except Exception:
                pass

    # 4) Fallback genérico: <section id="..."> (Farmacologia etc.)
    aula_por_id = {}
    for gm in re.finditer(r'<div class="grp-h"[^>]*>.*?<span class="lbl"[^>]*>(.*?)</span>.*?<div class="grp-items">(.*?)</div>\s*</div>', doc, re.S):
        glbl = limpar(gm.group(1))
        for im in re.finditer(r'data-id="([\w-]+)"', gm.group(2)):
            aula_por_id[im.group(1)] = glbl
    for p in re.finditer(r'<section[^>]*\bid="([\w-]+)"[^>]*>(.*?)</section>', doc, re.S):
        sid_raw, corpo = p.group(1), p.group(2)
        sid = sid_raw[5:] if sid_raw.startswith("pane-") else sid_raw
        if sid in ("home", "mrev", "sim-r") or re.match(r"^sim(?:u|-)", sid):
            continue
        t = limpar((re.search(r"<h[12][^>]*>(.*?)</h[12]>", corpo, re.S) or [None, sid])[1])
        k_lbl = re.search(r'<div class="k"[^>]*>(.*?)</div>', corpo, re.S)
        al = aula_por_id.get(sid) or (limpar(k_lbl.group(1)).split("·")[0].strip() if k_lbl else m["nome"])
        tx = limpar(corpo)[:2800]
        if len(tx) > 60:
            segs.append({"id": "#" + sid, "aula": al, "titulo": t, "texto": tx})
    return segs


def gerar():
    OUT.mkdir(parents=True, exist_ok=True)
    por_periodo = {}
    for m in materias_hub():
        segs = extrair_segmentos(m)
        if segs:
            (OUT / f"{m['k']}.json").write_text(json.dumps(segs, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        p = m["periodo"]
        lista = por_periodo.setdefault(p, [])
        # entrada de topo da matéria + segmentos resumidos (isolados no arquivo do período)
        lista.append({"k": m["k"], "mat": m["nome"], "aula": m["nome"], "titulo": m["nome"], "href": m["href"], "texto": m["desc"] + " " + " ".join(m["tags"])})
        for s in segs:
            sid = s["id"]
            if m["k"] == "pato" and "/" in sid and not sid.startswith("#"):
                aula_k, seg_k = sid.split("/", 1)
                if aula_k.startswith("pratica"):
                    href = f"{m['href']}?parte={aula_k}&aula={aula_k}&seg={seg_k}"
                else:
                    href = f"{m['href']}?aula={aula_k}&seg={seg_k}"
            else:
                href = m["href"] + (sid if sid.startswith("#") else "")
            lista.append({"k": m["k"], "mat": m["nome"], "aula": s["aula"], "titulo": s["titulo"], "href": href, "texto": s["texto"][:1400]})
    for p, itens in por_periodo.items():
        (OUT / f"p{p}.json").write_text(json.dumps(itens, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"  busca: _tema/busca/p{p}.json ({len(itens)} entradas, isolado no {p}º período)")


if __name__ == "__main__":
    gerar()
