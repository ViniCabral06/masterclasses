# -*- coding: utf-8 -*-
"""Mescla edições feitas pela caneta ao vivo direto nos HTMLs reais dos masters.

As edições ficam no site (D1 da Cloudflare, tabela edicoes); páginas que ainda não têm edição lá
usam o _tema/edicoes.json antigo. Se a Cloudflare está configurada neste PC (nuvem.pronto()),
o script lê as duas fontes; sem ela, só o _tema/edicoes.json.

Por padrão roda em modo simulação (dry-run), mostrando o que casou e o que ficou órfão.
Com --aplicar, grava as alterações nos HTMLs e tira as edições incorporadas do _tema/edicoes.json e do D1.
Depois do --aplicar, publique logo (python publicar.py): até o deploy, o texto mesclado some do site.

Uso:
  python mesclar_edicoes.py            mostra o relatório (não altera nada)
  python mesclar_edicoes.py --aplicar  incorpora edições de texto nos HTMLs e limpa as edições
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ARQ = ROOT / "_tema" / "edicoes.json"


def norm(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def sem_tags(s):
    return norm(re.sub(r"<[^>]+>", " ", s))


def main(args):
    aplicar = "--aplicar" in args
    local = json.loads(ARQ.read_text(encoding="utf-8")) if ARQ.exists() else {}
    nuvem, lidos, nv = {}, {}, None
    try:
        import nuvem as _nv
        if _nv.pronto():
            nv = _nv
            for pg, (d, atualizado) in nv.ler_edicoes().items():
                nuvem[pg] = d
                lidos[pg] = atualizado
            print(f"Nuvem: {len(nuvem)} página(s) com edições no site.")
        else:
            print("Cloudflare não configurada neste PC: só o _tema/edicoes.json.")
    except Exception as e:
        print(f"Não consegui ler as edições do site ({e}). Nada foi alterado."); return 1
    # a nuvem vence: página com linha no D1 ignora o que o _tema/edicoes.json tinha dela
    dados = dict(local)
    dados.update(nuvem)
    dados = {pg: o for pg, o in dados.items() if o.get("t") or o.get("b") or o.get("i")}
    if not dados:
        print("Nenhuma edição da caneta para mesclar."); return 0
    mexidas, novos = set(), {}

    mescladas, mantidas, orfas = 0, 0, 0
    for pg in list(dados.keys()):
        obj = dados[pg]
        alvo = ROOT / pg
        if not alvo.exists():
            print(f"! Arquivo ausente: {pg}")
            orfas += len(obj.get("t", []))
            continue
        html = alvo.read_text(encoding="utf-8")
        novo_html = html
        restantes_t = []
        for item in obj.get("t", []):
            tag = item.get("tag", "p")
            q = norm(item.get("q", ""))
            r = item.get("r", "")
            # procura tag simples no HTML cujo texto interno normalizado bata com q
            pad = re.compile(rf"(<{re.escape(tag)}\b[^>]*>)(.*?)(</{re.escape(tag)}>)", re.I | re.S)
            achou = None
            for m in pad.finditer(novo_html):
                if sem_tags(m.group(2)) == q:
                    achou = m
                    break
            if achou:
                print(f"OK   {pg} [{item.get('id')}]: <{tag}> \"{q[:60]}\" -> \"{sem_tags(r)[:60]}\"")
                if aplicar:
                    nt = item.get("nt") or tag
                    ab = re.sub(rf"^<{re.escape(tag)}\b", f"<{nt}", achou.group(1), flags=re.I)
                    novo_html = novo_html[:achou.start()] + ab + r + f"</{nt}>" + novo_html[achou.end():]
                mescladas += 1
            else:
                print(f"PUL  {pg} [{item.get('id')}]: texto gerado por JS ou órfão (mantido em edicoes.json) — \"{q[:55]}\"")
                restantes_t.append(item)
                mantidas += 1
        if aplicar and novo_html != html:
            novos[pg] = (alvo, novo_html)
            obj["t"] = restantes_t
            mexidas.add(pg)
    if aplicar and mescladas:
        # D1 primeiro: página que alguém editou pela caneta no meio fica de fora (HTML intacto)
        perdidas = []
        if nv:
            enviar = {pg: ({k: dados[pg].get(k, []) for k in ("t", "b", "i")}, lidos.get(pg)) for pg in mexidas}
            perdidas = nv.gravar_edicoes(enviar)
            if perdidas:
                print("\n! Alguém editou pela caneta durante a mesclagem; rode de novo para: " + ", ".join(perdidas))
        for pg in mexidas:
            if pg in perdidas:
                continue
            alvo, novo_html = novos[pg]
            alvo.write_text(novo_html, encoding="utf-8", newline="")
            if nv:
                local.pop(pg, None)  # a nuvem passa a ser a fonte desta página
            else:
                local[pg] = dados[pg]
        local = {pg: o for pg, o in local.items() if o.get("t") or o.get("b") or o.get("i")}
        ARQ.write_text(json.dumps(local, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"\nAplicadas as edições nos HTMLs. Publique agora: python publicar.py \"Mescla da caneta\"")
    else:
        print(f"\nResumo (simulação): {mescladas} pronta(s) para mesclar, {mantidas} mantida(s) em JS/JSON, {orfas} órfã(s).")
        if mescladas:
            print("Rode `python mesclar_edicoes.py --aplicar` para incorporar nos HTMLs.")
    return 0


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    sys.exit(main(sys.argv[1:]))
