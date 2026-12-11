# -*- coding: utf-8 -*-
# Testes do puxar/enviar do publicar.py, em repositórios temporários (rode da raiz:
# py -m unittest servidor/test/test_publicar.py). Sem rede.
import contextlib, io, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ))
import publicar  # noqa: E402


def git(pasta, *args):
    r = subprocess.run(["git", *args], cwd=pasta, capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise AssertionError(f"git {' '.join(args)}: {r.stdout}{r.stderr}")
    return r.stdout.strip()


class TestePublicarGit(unittest.TestCase):
    """GitHub de mentira (origin.git), o PC de quem publica (eu) e o do outro."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        git(self.tmp, "init", "-q", "--bare", "-b", "main", "origin.git")
        self.eu = self.clonar("eu")
        self.commitar(self.eu, "pagina.txt", "base\n")
        git(self.eu, "push", "-qu", "origin", "main")
        self.outro = self.clonar("outro")
        self.addCleanup(setattr, publicar, "ROOT", publicar.ROOT)
        publicar.ROOT = self.eu

    def clonar(self, nome):
        git(self.tmp, "clone", "-q", "origin.git", nome)
        pasta = self.tmp / nome
        for chave, valor in (("user.name", nome), ("user.email", nome + "@teste.test"), ("core.autocrlf", "false")):
            git(pasta, "config", chave, valor)
        return pasta

    def commitar(self, pasta, arquivo, texto):
        (pasta / arquivo).write_text(texto, encoding="utf-8")
        git(pasta, "add", arquivo)
        git(pasta, "commit", "-qm", f"{arquivo}: {texto.strip()}")

    def juntar_com_conflito(self, concluir=True):
        """Como em `git merge dev`: dois ramos mudam a mesma linha e o conflito é resolvido à mão."""
        git(self.eu, "switch", "-qc", "dev")
        self.commitar(self.eu, "pagina.txt", "do dev\n")
        git(self.eu, "switch", "-q", "main")
        self.commitar(self.eu, "pagina.txt", "do main\n")
        git(self.eu, "push", "-q")
        r = subprocess.run(["git", "merge", "dev"], cwd=self.eu, capture_output=True)
        self.assertNotEqual(r.returncode, 0, "o merge devia dar conflito")
        (self.eu / "pagina.txt").write_text("resolvido\n", encoding="utf-8")
        git(self.eu, "add", "pagina.txt")
        if concluir:
            git(self.eu, "commit", "-qm", "junta o dev")

    def outro_publica(self):
        git(self.outro, "pull", "-q")
        self.commitar(self.outro, "do-outro.txt", "novidade\n")
        git(self.outro, "push", "-q")

    def rodar(self, funcao, *args):
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            return funcao(*args)

    def cabeca(self):
        return git(self.eu, "rev-parse", "HEAD")

    def sem_rebase_pendente(self):
        self.assertFalse((self.eu / ".git" / "rebase-merge").exists(), "ficou um rebase pela metade")

    def test_merge_nao_enviado_fica_intacto(self):
        self.juntar_com_conflito()
        antes = self.cabeca()
        self.rodar(publicar.puxar)
        self.assertEqual(self.cabeca(), antes)
        self.assertEqual((self.eu / "pagina.txt").read_text(encoding="utf-8"), "resolvido\n")
        self.sem_rebase_pendente()

    def test_merge_nao_enviado_e_github_na_frente_para_sem_mexer(self):
        self.juntar_com_conflito()
        self.outro_publica()
        antes = self.cabeca()
        with self.assertRaises(SystemExit) as erro:
            self.rodar(publicar.puxar)
        self.assertIn("git pull --no-rebase", str(erro.exception))
        self.assertEqual(self.cabeca(), antes)
        self.assertEqual(git(self.eu, "status", "--porcelain"), "")
        self.sem_rebase_pendente()

    def test_depois_de_seguir_a_mensagem_publica(self):
        self.juntar_com_conflito()
        self.outro_publica()
        git(self.eu, "pull", "-q", "--no-rebase", "--no-edit")
        antes = self.cabeca()
        self.rodar(publicar.puxar)
        self.assertEqual(self.cabeca(), antes)

    def test_sem_merge_puxa_com_rebase_e_guarda_o_que_nao_foi_commitado(self):
        self.commitar(self.eu, "meu.txt", "meu commit\n")
        (self.eu / "pagina.txt").write_text("editando\n", encoding="utf-8")
        self.outro_publica()
        self.rodar(publicar.puxar)
        self.assertTrue((self.eu / "do-outro.txt").is_file())
        self.assertTrue((self.eu / "meu.txt").is_file())
        self.assertEqual((self.eu / "pagina.txt").read_text(encoding="utf-8"), "editando\n")
        self.assertEqual(git(self.eu, "rev-list", "--merges", "--count", "HEAD"), "0")

    def test_merge_pela_metade_nao_publica(self):
        self.juntar_com_conflito(concluir=False)
        antes = self.cabeca()
        with self.assertRaises(SystemExit):
            self.rodar(publicar.puxar)
        self.assertEqual(self.cabeca(), antes)
        self.assertTrue((self.eu / ".git" / "MERGE_HEAD").is_file())

    def test_arquivo_com_marcador_de_conflito_nao_publica(self):
        """O pull devolve o que não estava commitado e pode dar conflito saindo com sucesso."""
        (self.eu / "pagina.txt").write_text("editando\n", encoding="utf-8")
        self.commitar(self.outro, "pagina.txt", "do outro\n")
        git(self.outro, "push", "-q")
        with self.assertRaises(SystemExit):
            self.rodar(publicar.puxar)
        self.assertIn("<<<<<<<", (self.eu / "pagina.txt").read_text(encoding="utf-8"))
        with self.assertRaises(SystemExit):  # rodar de novo também não deixa passar
            self.rodar(publicar.puxar)

    def test_envia_o_merge_mesmo_sem_arquivo_novo(self):
        self.juntar_com_conflito()
        self.assertTrue(self.rodar(publicar.enviar, "publica"))
        self.assertEqual(git(self.tmp / "origin.git", "rev-parse", "main"), self.cabeca())

    def test_nada_novo_nao_envia(self):
        self.assertFalse(self.rodar(publicar.enviar, "publica"))


if __name__ == "__main__":
    unittest.main()
