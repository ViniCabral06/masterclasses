# -*- coding: utf-8 -*-
# Testes do nuvem.py (rode da raiz: py -m unittest servidor/test/test_nuvem.py). Sem rede nem wrangler.
import json, shutil, subprocess, sys, tempfile, unittest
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
        nuvem.USAR_R2 = True  # os testes cobrem o modo com R2; o modo sem R2 tem teste próprio
        self.addCleanup(setattr, nuvem, "USAR_R2", False)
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
        # "Git" falso: lista o que está em self.git (caminhos rastreados) sob a pasta pedida.
        self.git = {"Resumos/r.pdf", "Micro/micro.html", "Micro/aulas/a1.html"}
        self.antes = (nuvem.ROOT, publicar.ROOT, nuvem.executar, nuvem.git_ls)
        nuvem.git_ls = lambda pasta: sorted(x for x in self.git if x.startswith(pasta.rstrip("/") + "/"))
        nuvem.ROOT = r
        publicar.ROOT = r
        self.ms = [{"k": "micro", "nome": "Microbiologia", "arquivo": "Micro/micro.html", "modo": "tema"},
                   {"k": "to", "nome": "TO", "arquivo": "Técnicas operatórias/to.html", "modo": "tema"}]

    def tearDown(self):
        nuvem.ROOT, publicar.ROOT, nuvem.executar, nuvem.git_ls = self.antes
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_central_e_baralhos_por_periodo(self):
        escrever(self.tmp / "flashcards.html", "<html></html>")
        for caminho in ("_tema/flash/p4.json", "_tema/flash/p5.json", "_tema/calendario-provas.json"):
            escrever(self.tmp / caminho, "{}")
        with (self.tmp / "index.html").open("a", encoding="utf-8") as f:
            f.write('<script>const dir="_tema/flash", cal="_tema/calendario-provas.json";</script>')
        dest = nuvem.montar(self.ms)
        m = json.loads((dest / "acesso.json").read_text(encoding="utf-8"))
        self.assertTrue((dest / "flashcards.html").is_file())
        self.assertEqual(m["arquivos"]["flashcards.html"], "tema")
        for n in (4, 5):
            self.assertEqual(m["arquivos"][f"_tema/flash/p{n}.json"], n)
        self.assertIn("_tema/calendario-provas.json", m["admin"])
        self.assertFalse(any(p.startswith("_tema/flash/") or p == "_tema/calendario-provas.json" for p in m["publico"]))
    def test_mapa_acesso(self):
        m = nuvem.mapa_acesso(self.ms)
        self.assertEqual(m["pastas"]["Técnicas operatórias/"], 5)
        self.assertEqual(m["pastas"]["Micro/"], 4)
        self.assertEqual(m["pastas"]["Resumos/"], 4)
        self.assertEqual(m["arquivos"]["_tema/busca/p5.json"], 5)
        self.assertEqual(m["arquivos"]["_tema/busca/p4.json"], 4)
        self.assertEqual(m["arquivos"]["_tema/flash/to.txt"], 5)
        self.assertEqual(m["periodos"], [4, 5])
        self.assertEqual(m["admin"], ["admin.html"])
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

    def test_sem_r2_midia_vai_nos_assets(self):
        nuvem.USAR_R2 = False
        d = nuvem.montar(self.ms)
        self.assertTrue((d / "Micro/_img/a.webp").is_file())
        self.assertEqual(nuvem.enviar_midia(self.ms), 0)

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

    def test_publicar_worker_producao_e_teste(self):
        (self.tmp / "servidor/node_modules").mkdir(parents=True, exist_ok=True)
        chamadas = []
        nuvem.executar = lambda cmd, **kw: chamadas.append(cmd)
        nuvem.publicar_worker()
        self.assertEqual(chamadas, [
            ["npx", "wrangler", "d1", "migrations", "apply", "masterclasses", "--remote"],
            ["npx", "wrangler", "deploy"]])
        chamadas.clear()
        nuvem.publicar_worker(teste=True)
        self.assertEqual(chamadas, [
            ["npx", "wrangler", "d1", "migrations", "apply", "masterclasses-teste", "--remote", "--env", "teste"],
            ["npx", "wrangler", "deploy", "--env", "teste"]])

    def test_pronto(self):
        (self.tmp / "servidor/wrangler.jsonc").write_text('{"database_id":"PREENCHER_NA_TAREFA_10"}')
        self.assertFalse(nuvem.pronto(executar_whoami=lambda: True))
        (self.tmp / "servidor/wrangler.jsonc").write_text('{"database_id":"abc"}')
        self.assertTrue(nuvem.pronto(executar_whoami=lambda: True))
        self.assertFalse(nuvem.pronto(executar_whoami=lambda: False))

    def test_tema_por_materia_sem_vazar(self):
        # 'dic' está em SUBJECTS sem master em ms; 'orfa' não está em SUBJECTS.
        hub = HUB.replace("  to:{", "  dic:{\n    periodo:5,\n    name:\"DIC\",\n    game:\"x\"\n  },\n  to:{")
        escrever(self.tmp / "index.html", hub)
        for f in ("_tema/flash/dic.txt", "_tema/questoes/dic.json", "_tema/flash/orfa.txt",
                  "_tema/habilidades/orfa.json", "_tema/busca/orfa.json", "_tema/questoes/sub/x.json"):
            escrever(self.tmp / f, "x")
        m = nuvem.mapa_acesso(self.ms)
        self.assertEqual(m["arquivos"]["_tema/flash/dic.txt"], 5)
        self.assertEqual(m["arquivos"]["_tema/questoes/dic.json"], 5)
        for f in ("_tema/flash/orfa.txt", "_tema/habilidades/orfa.json", "_tema/busca/orfa.json", "_tema/questoes/sub/x.json"):
            self.assertNotIn(f, m["arquivos"])
            self.assertIn(f, m["admin"])
        self.assertEqual(m["periodos"], [4, 5])

    def test_montar_irmaos_do_master(self):
        escrever(self.tmp / "Micro/pratica1.html", "<p>")
        escrever(self.tmp / "Micro/dados.json", "{}")
        escrever(self.tmp / "Micro/rascunho.html", "<p>")  # fora do Git: não entra
        self.git |= {"Micro/pratica1.html", "Micro/dados.json", "Micro/rascunho.py", "Micro/notas.md"}
        d = nuvem.montar(self.ms)
        arqs = {p.relative_to(d).as_posix() for p in d.rglob("*") if p.is_file()}
        self.assertIn("Micro/pratica1.html", arqs); self.assertIn("Micro/dados.json", arqs)
        self.assertNotIn("Micro/rascunho.html", arqs)
        self.assertNotIn("Micro/rascunho.py", arqs); self.assertNotIn("Micro/notas.md", arqs)
        mapa = json.loads((d / "acesso.json").read_text("utf-8"))
        self.assertTrue("Micro/pratica1.html".startswith(next(p for p in mapa["pastas"] if p == "Micro/")))

    def test_montar_resumos_so_do_git(self):
        escrever(self.tmp / "Resumos/pessoal.docx")
        escrever(self.tmp / "Resumos/rascunho.html", "x")
        d = nuvem.montar(self.ms)
        self.assertFalse((d / "Resumos/rascunho.html").exists())
        self.assertFalse((d / "Resumos/pessoal.docx").exists())

    def test_git_ls_de_verdade(self):
        git = lambda *a: subprocess.run(["git", *a], cwd=self.tmp, check=True, capture_output=True)
        git("init", "-q")
        git("add", "Resumos/r.pdf")
        escrever(self.tmp / "Resumos/fora.html", "x")
        nuvem.git_ls = self.antes[3]
        self.assertEqual(nuvem.git_ls("Resumos"), ["Resumos/r.pdf"])

    def test_enviar_midia_falha_salva_os_outros(self):
        def falso(cmd, **kw):
            if any("b.png" in c for c in cmd):
                raise FileNotFoundError("npx")
        nuvem.executar = falso
        with self.assertRaises(SystemExit) as e:
            nuvem.enviar_midia(self.ms)
        self.assertIn("Node/npx", str(e.exception.code))
        man = json.loads((self.tmp / "servidor/r2-manifesto.json").read_text("utf-8"))
        self.assertEqual(sorted(man), ["Micro/_img/a.webp"])

    def test_aviso_repo_publico(self):
        R = lambda saida, cod=0: (lambda: type("R", (), {"returncode": cod, "stdout": saida})())
        self.assertIn("público", nuvem.aviso_repo_publico(R("false")))
        self.assertIsNone(nuvem.aviso_repo_publico(R("true")))
        self.assertIsNone(nuvem.aviso_repo_publico(R("", 1)))
        def quebra():
            raise subprocess.TimeoutExpired("gh", 20)
        self.assertIsNone(nuvem.aviso_repo_publico(quebra))

    def test_arquivos_do_site(self):
        arqs = publicar.arquivos_do_site(self.ms)
        self.assertNotIn("servidor", arqs)
        self.assertFalse(any(a.startswith("servidor/node_modules") for a in arqs))
        self.assertIn("servidor/src", arqs); self.assertIn("servidor/wrangler.jsonc", arqs)
        self.assertNotIn("servidor/r2-manifesto.json", arqs)  # não existe aqui


if __name__ == "__main__":
    unittest.main()
