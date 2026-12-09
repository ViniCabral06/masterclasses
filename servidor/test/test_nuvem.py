# -*- coding: utf-8 -*-
# Testes do nuvem.py (rode da raiz: py -m unittest servidor/test/test_nuvem.py). Sem rede nem wrangler.
import json, shutil, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ))
import nuvem, publicar  # noqa: E402

HUB = """<html><head><link rel="stylesheet" href="_tema/base.css?v=1"><script src="_tema/hub-conta.js"></script>
<script type="importmap">{"imports":{"x":"_tema/modelos.js"}}</script></head><body><img src="_tema/hub/a.webp">
<script>const SUBJECTS = {
  micro:{
    name:"Microbiologia",
    href:"Micro/micro.html",
    desc:"x"
  },
  to:{
    periodo:5,
    name:"Técnicas Operatórias",
    href:"Técnicas operatórias/to.html",
    desc:"y"
  }
};
const TICK = [];
fetch('_tema/busca/p4.json')</script></body></html>"""


def escrever(p, dados=b"x"):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(dados if isinstance(dados, bytes) else dados.encode("utf-8"))


class TesteNuvem(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        r = self.tmp
        escrever(r / "index.html", HUB)
        escrever(r / "_tema/base.css", "@font-face{src:url(fontes/a.woff2)}")
        escrever(r / "_tema/vidro.css", "a{}")
        escrever(r / "_tema/fontes/a.woff2")
        escrever(r / "_tema/hub-conta.js"); escrever(r / "_tema/modelos.js"); escrever(r / "_tema/hub/a.webp")
        escrever(r / "_tema/sincronizar.js"); escrever(r / "_tema/editor-chave.json", "{}")
        escrever(r / "_tema/busca/p4.json", "{}"); escrever(r / "_tema/busca/p5.json", "{}")
        escrever(r / "Micro/micro.html", "<html></html>")
        escrever(r / "Micro/_img/a.webp", b"img1"); escrever(r / "Micro/_img/memes.json", "[]")
        escrever(r / "Micro/aulas/a1.html", "<p>")
        escrever(r / "Micro/rascunho.py", "x"); escrever(r / "Micro/notas.md", "x")
        escrever(r / "Técnicas operatórias/to.html", "<html></html>")
        escrever(r / "Técnicas operatórias/img/b.png", b"img2")
        escrever(r / "Resumos/r.pdf")
        for p in ("entrar", "conta", "admin"):
            escrever(r / f"servidor/paginas/{p}.html",
                     '<link href="_tema/base.css"><link href="_tema/vidro.css"><script src="_tema/sincronizar.js"></script>')
        escrever(r / "servidor/wrangler.jsonc", "{}")
        escrever(r / "servidor/src/index.js"); escrever(r / "servidor/node_modules/x/y.js")
        self.antes = (nuvem.ROOT, publicar.ROOT, nuvem.executar)
        nuvem.ROOT = r
        publicar.ROOT = r
        self.ms = [{"k": "micro", "nome": "Microbiologia", "arquivo": "Micro/micro.html", "modo": "tema"},
                   {"k": "to", "nome": "TO", "arquivo": "Técnicas operatórias/to.html", "modo": "tema"}]

    def tearDown(self):
        nuvem.ROOT, publicar.ROOT, nuvem.executar = self.antes
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_mapa_acesso(self):
        m = nuvem.mapa_acesso(self.ms)
        self.assertEqual(m["pastas"]["Técnicas operatórias/"], 5)
        self.assertEqual(m["pastas"]["Micro/"], 4)
        self.assertEqual(m["pastas"]["Resumos/"], 4)
        self.assertEqual(m["arquivos"]["_tema/busca/p5.json"], 5)
        self.assertEqual(m["arquivos"]["_tema/busca/p4.json"], 4)
        self.assertEqual(m["arquivos"]["_tema/flash/to.txt"], 5)
        self.assertEqual(m["periodos"], [4, 5])
        self.assertEqual(m["admin"], ["_tema/editor-chave.json", "admin.html"])
        self.assertEqual(m["logado"], ["conta.html"])
        self.assertEqual(m["tema"], ["_tema/"])
        for p in ("index.html", "entrar.html", "acesso-publico.json", "_tema/base.css", "_tema/vidro.css",
                  "_tema/fontes/a.woff2", "_tema/hub-conta.js", "_tema/modelos.js", "_tema/hub/a.webp",
                  "_tema/sincronizar.js"):
            self.assertIn(p, m["publico"])
        self.assertNotIn("_tema/busca/p4.json", m["publico"])
        # prefixo sempre termina em '/', nunca vazio (senão o startsWith pega demais)
        for pre in list(m["pastas"]) + m["tema"]:
            self.assertTrue(pre and pre.endswith("/"), pre)

    def test_prefixo_invalido(self):
        with self.assertRaises(ValueError):
            nuvem.conferir_prefixos({"pastas": {"": 4}, "tema": ["_tema/"]})
        with self.assertRaises(ValueError):
            nuvem.conferir_prefixos({"pastas": {}, "tema": ["_tema"]})

    def test_montar(self):
        d = nuvem.montar(self.ms)
        arqs = {p.relative_to(d).as_posix() for p in d.rglob("*") if p.is_file()}
        self.assertIn("entrar.html", arqs); self.assertIn("conta.html", arqs); self.assertIn("admin.html", arqs)
        self.assertIn("Micro/aulas/a1.html", arqs); self.assertIn("Micro/_img/memes.json", arqs)
        self.assertIn("_tema/hub/a.webp", arqs)  # _tema nunca vai para o R2
        self.assertIn("acesso.json", arqs); self.assertIn("acesso-publico.json", arqs)
        self.assertNotIn("Micro/_img/a.webp", arqs)
        self.assertNotIn("Técnicas operatórias/img/b.png", arqs)
        self.assertFalse(any(a.endswith((".py", ".md")) or a.startswith(("servidor/", ".claude/")) for a in arqs))
        self.assertEqual(json.loads((d / "acesso-publico.json").read_text("utf-8")), {"periodos": [4, 5]})

    def test_montar_barra_grande(self):
        escrever(self.tmp / "Micro/aulas/grande.html", b"")
        with open(self.tmp / "Micro/aulas/grande.html", "wb") as f:
            f.truncate(26 * 1024 * 1024)
        with self.assertRaises(SystemExit):
            nuvem.montar(self.ms)

    def test_enviar_midia(self):
        chamadas = []
        nuvem.executar = lambda cmd, **kw: chamadas.append(cmd)
        self.assertEqual(nuvem.enviar_midia(self.ms), 2)
        chaves = sorted(c[c.index("put") + 1] for c in chamadas)
        self.assertEqual(chaves, ["masterclasses-midia/Micro/_img/a.webp", "masterclasses-midia/Técnicas operatórias/img/b.png"])
        man = json.loads((self.tmp / "servidor/r2-manifesto.json").read_text("utf-8"))
        self.assertEqual(sorted(man), ["Micro/_img/a.webp", "Técnicas operatórias/img/b.png"])
        chamadas.clear()
        escrever(self.tmp / "Micro/_img/a.webp", b"img1-novo")
        self.assertEqual(nuvem.enviar_midia(self.ms), 1)
        self.assertEqual(len(chamadas), 1)
        self.assertIn("masterclasses-midia/Micro/_img/a.webp", chamadas[0])

    def test_pronto(self):
        (self.tmp / "servidor/wrangler.jsonc").write_text('{"database_id":"PREENCHER_NA_TAREFA_10"}')
        self.assertFalse(nuvem.pronto(executar_whoami=lambda: True))
        (self.tmp / "servidor/wrangler.jsonc").write_text('{"database_id":"abc"}')
        self.assertTrue(nuvem.pronto(executar_whoami=lambda: True))
        self.assertFalse(nuvem.pronto(executar_whoami=lambda: False))

    def test_arquivos_do_site(self):
        arqs = publicar.arquivos_do_site(self.ms)
        self.assertNotIn("servidor", arqs)
        self.assertFalse(any(a.startswith("servidor/node_modules") for a in arqs))
        self.assertIn("servidor/src", arqs); self.assertIn("servidor/wrangler.jsonc", arqs)
        self.assertNotIn("servidor/r2-manifesto.json", arqs)  # não existe aqui


if __name__ == "__main__":
    unittest.main()
