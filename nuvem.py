# -*- coding: utf-8 -*-
"""
Publica o site na Cloudflare (Worker + R2 + D1). Chamado pelo publicar.py.

  montar(ms)        recria _site_cf/ (o que o Worker serve como assets) e grava acesso.json
  enviar_midia(ms)  envia ao R2 só as imagens/áudios novos ou alterados (servidor/r2-manifesto.json)
  publicar_worker() aplica as migrações do D1 e faz o deploy do Worker (teste=True: Worker e D1 de teste)
  pronto()          diz se este PC está configurado para publicar na Cloudflare
"""
import hashlib, json, re, shutil, subprocess, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MIDIA = ("_img", "aulas", "audios", "imagens", "img", "midia")  # igual ao publicar.py
EXT_R2 = {".webp", ".jpg", ".jpeg", ".png", ".gif", ".mp3", ".m4a", ".mp4"}
BUCKET = "masterclasses-midia"
# Mídia (imagens/áudio) no R2. False: vai junto com os assets (limite 20 mil arquivos), sem cartão.
# Para desligar: False aqui e comente "r2_buckets" no servidor/wrangler.jsonc.
USAR_R2 = True
LIMITE_ARQUIVOS = 20000  # limite de arquivos dos assets no plano grátis
LIMITE_ASSET = 25 * 1024 * 1024  # limite de arquivo dos assets do Worker
NUNCA_EXT = {".py", ".md"}
# Pastas do _tema com um arquivo por matéria (<chave>.<ext>): cada um é do período da sua matéria.
POR_MATERIA = ("questoes", "habilidades", "flash", "busca")
NUNCA_DIR = {".claude", "servidor", "docs", "_testes", ".superpowers", "__pycache__", "node_modules"}
# Resumos/ só tem material do 4º período. Mude aqui quando houver resumo de outro período.
PERIODO_RESUMOS = 4
URL = "https://masterclasses.masterclasses-med.workers.dev/"  # trocar pelo domínio final, se houver
# Ambiente de teste (branch dev, `python publicar.py --teste`): env "teste" do servidor/wrangler.jsonc,
# Worker próprio e banco D1 próprio; a mídia é a mesma do R2 de produção.
URL_TESTE = "https://masterclasses-teste.masterclasses-med.workers.dev/"
D1 = {False: "masterclasses", True: "masterclasses-teste"}


def git_ls(pasta):
    """Arquivos rastreados pelo Git dentro de 'pasta' (caminhos relativos à raiz). Trocado nos testes."""
    r = subprocess.run(["git", "ls-files", "-z", "--", pasta], cwd=ROOT, capture_output=True, check=True)
    return [x for x in r.stdout.decode("utf-8").split("\0") if x]


def executar(cmd, **kw):
    """Roda um comando (trocado por um falso nos testes). Falha → CalledProcessError."""
    return subprocess.run(cmd, check=True, **kw)


def chave(p):
    """Caminho no site: barras normais, NFC, sem '/' inicial (igual ao normalizar do Worker)."""
    return unicodedata.normalize("NFC", Path(p).relative_to(ROOT).as_posix()).lstrip("/")


def periodos_do_hub():
    """{chave: período} lido de SUBJECTS no index.html; sem 'periodo', é do 4º (como o PER do hub)."""
    s = (ROOT / "index.html").read_text(encoding="utf-8")
    bloco = s[s.index("const SUBJECTS"):s.index("const TICK")]
    out = {}
    for m in re.finditer(r'(\w+)\s*:\s*\{(.*?)\n\s*\}', bloco, re.S):
        p = re.search(r'periodo\s*:\s*(\d+)', m.group(2))
        out[m.group(1)] = int(p.group(1)) if p else 4
    return out


def pasta_de(m):
    """Prefixo da pasta da matéria ('Micro/'), ou None se o master está na raiz."""
    pai = Path(m["arquivo"]).parent.as_posix()
    return None if pai in ("", ".") else unicodedata.normalize("NFC", pai) + "/"


def _refs_tema(texto):
    """Caminhos _tema/... citados num HTML (src, href, import map, strings), sem ?v=."""
    return {r.split("?")[0] for r in re.findall(r'_tema/[^"\'\s)?,`]+', texto)}


def _fontes_do_css(css):
    """Arquivos que um CSS do tema cita em url(...), relativos a ele."""
    out = set()
    for u in re.findall(r'url\(\s*["\']?([^"\')?#]+)', css.read_text(encoding="utf-8", errors="ignore")):
        if u.startswith(("data:", "http:", "https:", "/")):
            continue
        alvo = (css.parent / u).resolve()
        if alvo.is_file():
            out.add(chave(alvo))
    return out


def publico():
    """O que abre sem login: hub, página de entrar e o tema que hub e páginas de conta carregam."""
    pub = {"index.html", "entrar.html", "acesso-publico.json", "_tema/sincronizar.js"}
    textos = [(ROOT / "index.html").read_text(encoding="utf-8")]
    for p in ("entrar", "conta", "admin"):
        f = ROOT / "servidor" / "paginas" / f"{p}.html"
        if f.exists():
            textos.append(f.read_text(encoding="utf-8"))
    for t in textos:
        for r in _refs_tema(t):
            if r.rstrip("/") in ("_tema/busca", "_tema/flash", "_tema/calendario-provas.json") or r.startswith(("_tema/busca/", "_tema/flash/")):
                continue
            f = ROOT / r
            if f.is_file():
                pub.add(r)
            elif f.is_dir():  # ex.: _tema/hub/shots
                pub.update(chave(x) for x in f.rglob("*") if x.is_file())
    for r in list(pub):
        if r.endswith(".css") and (ROOT / r).is_file():
            pub |= _fontes_do_css(ROOT / r)
    # pastas citadas por arquivos (ex.: _tema/hub/a.webp → todo _tema/hub/ entra)
    hub = ROOT / "_tema" / "hub"
    if any(r.startswith("_tema/hub/") for r in pub) and hub.is_dir():
        pub.update(chave(x) for x in hub.rglob("*") if x.is_file())
    return sorted(r for r in pub if not r.startswith(("_tema/busca/", "_tema/flash/")) and r != "_tema/calendario-provas.json")


def conferir_prefixos(mapa):
    """Prefixo sem '/' no fim (ou vazio) faria o startsWith do Worker liberar demais."""
    for pre in list(mapa.get("pastas", {})) + list(mapa.get("tema", [])):
        if not pre or not pre.endswith("/"):
            raise ValueError(f"prefixo inválido no acesso.json: {pre!r}")


def mapa_acesso(ms):
    per = periodos_do_hub()
    pastas, arquivos = {}, {}
    for m in ms:
        n = per.get(m["k"], 4)
        pre = pasta_de(m)
        if pre:
            pastas[pre] = n
        else:
            arquivos[unicodedata.normalize("NFC", m["arquivo"])] = n
    if (ROOT / "Resumos").is_dir():
        pastas["Resumos/"] = PERIODO_RESUMOS
    periodos = sorted(set(pastas.values()) | set(arquivos.values()))
    for n in periodos:
        arquivos[f"_tema/busca/p{n}.json"] = n
        arquivos[f"_tema/flash/p{n}.json"] = n
    if (ROOT / "flashcards.html").is_file():
        arquivos["flashcards.html"] = "tema"
    # _tema/<pasta>/<chave>.*: período da matéria em SUBJECTS (inclusive as que não têm master, ex.: jogo).
    # Chave sem matéria conhecida nunca cai no prefixo 'tema' (liberaria para qualquer período): fica só admin.
    admin = ["admin.html"]
    if (ROOT / "_tema/calendario-provas.json").is_file():
        admin.append("_tema/calendario-provas.json")
    for m in ms:
        for f in (f"_tema/questoes/{m['k']}.json", f"_tema/habilidades/{m['k']}.json",
                  f"_tema/flash/{m['k']}.txt", f"_tema/busca/{m['k']}.json"):
            arquivos[f] = per.get(m["k"], 4)
    for sub in POR_MATERIA:
        d = ROOT / "_tema" / sub
        for f in (sorted(d.rglob("*")) if d.is_dir() else []):
            if not f.is_file():
                continue
            rel = chave(f)
            if rel in arquivos:
                continue
            if f.parent == d and f.stem in per:
                arquivos[rel] = per[f.stem]
            else:
                admin.append(rel)
    mapa = {"publico": publico(), "logado": ["conta.html"], "admin": admin,
            "tema": ["_tema/"], "pastas": pastas, "arquivos": arquivos, "periodos": periodos}
    conferir_prefixos(mapa)
    return mapa


def _proibido(rel):
    partes = Path(rel).parts
    return Path(rel).suffix.lower() in NUNCA_EXT or any(p in NUNCA_DIR for p in partes)


def midia(ms):
    """Arquivos que vão para o R2: imagens/áudios/vídeos das pastas MIDIA das matérias (nunca _tema/)."""
    out, vistos = [], set()
    for m in ms:
        pai = (ROOT / m["arquivo"]).parent
        for nome in MIDIA:
            d = pai / nome
            if not d.is_dir() or d in vistos:
                continue
            vistos.add(d)
            out += [f for f in d.rglob("*") if f.is_file() and f.suffix.lower() in EXT_R2]
    return sorted(set(out))


def montar(ms):
    """Recria _site_cf/ com o que o Worker serve como assets (sem a mídia do R2)."""
    dest = ROOT / "_site_cf"
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir()
    no_r2 = set(midia(ms)) if USAR_R2 else set()
    fontes = [ROOT / "index.html"]
    if (ROOT / "flashcards.html").is_file():
        fontes.append(ROOT / "flashcards.html")
    if (ROOT / "_tema").is_dir():
        fontes += [f for f in (ROOT / "_tema").rglob("*") if f.is_file()]
    # Resumos/: só o que está no Git (a pasta local pode ter rascunhos e arquivos pessoais).
    if (ROOT / "Resumos").is_dir():
        fontes += [ROOT / r for r in git_ls("Resumos") if (ROOT / r).is_file()]
    for m in ms:
        src = ROOT / m["arquivo"]
        if src.is_file():
            fontes.append(src)
        # Arquivos do Git ao lado do master (ex.: pratica1.html, dados .json), fora das pastas de mídia.
        if pasta_de(m):
            pai = src.parent.relative_to(ROOT).as_posix()
            for r in git_ls(pai):
                sub = Path(r).relative_to(pai).parts
                if sub and sub[0] not in MIDIA and (ROOT / r).is_file():
                    fontes.append(ROOT / r)
        for nome in MIDIA:
            d = src.parent / nome
            if d.is_dir():
                fontes += [f for f in d.rglob("*") if f.is_file()]
    copiados = set()
    for f in fontes:
        if f in no_r2:
            continue
        rel = chave(f)
        if rel in copiados or _proibido(rel):
            continue
        copiados.add(rel)
        alvo = dest / rel
        alvo.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, alvo)
    for p in sorted((ROOT / "servidor" / "paginas").glob("*.html")):
        shutil.copy2(p, dest / p.name)
    mapa = mapa_acesso(ms)
    (dest / "acesso.json").write_text(json.dumps(mapa, ensure_ascii=False, indent=1), encoding="utf-8")
    (dest / "acesso-publico.json").write_text(json.dumps({"periodos": mapa["periodos"]}), encoding="utf-8")
    n = sum(1 for f in dest.rglob("*") if f.is_file())
    if n > LIMITE_ARQUIVOS:
        sys.exit(f"{n} arquivos: passa do limite grátis da Cloudflare ({LIMITE_ARQUIVOS}). Ative o R2 (USAR_R2 = True).")
    if n > LIMITE_ARQUIVOS * 3 // 4:
        print(f"  Aviso: {n} de {LIMITE_ARQUIVOS} arquivos do plano grátis. Hora de ativar o R2 (USAR_R2 = True).")
    grandes = [f"{chave(f)} ({f.stat().st_size / 2**20:.0f} MiB)" for f in dest.rglob("*")
               if f.is_file() and f.stat().st_size > LIMITE_ASSET]
    if grandes:
        sys.exit("Arquivo grande demais para a Cloudflare (limite 25 MiB por arquivo):\n  " + "\n  ".join(grandes))
    return dest


def _sha(f):
    h = hashlib.sha256()
    with open(f, "rb") as fh:
        for b in iter(lambda: fh.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def enviar_midia(ms):
    """Envia ao R2 só o que mudou desde o manifesto; regrava o manifesto. Devolve quantos enviou."""
    if not USAR_R2:
        return 0
    man_f = ROOT / "servidor" / "r2-manifesto.json"
    man = json.loads(man_f.read_text(encoding="utf-8")) if man_f.exists() else {}
    novo, enviar = {}, []
    for f in midia(ms):
        k, h = chave(f), _sha(f)
        novo[k] = h
        if man.get(k) != h:
            enviar.append((k, f))

    def put(item):
        k, f = item
        executar(["npx", "wrangler", "r2", "object", "put", f"{BUCKET}/{k}", "--file", str(f), "--remote"],
                 cwd=ROOT / "servidor", shell=(sys.platform == "win32"))
        return k

    feitos, falhas = set(), []
    try:
        with ThreadPoolExecutor(8) as ex:
            futuros = {ex.submit(put, it): it[0] for it in enviar}
            for fut in as_completed(futuros):
                try:
                    feitos.add(fut.result())
                except OSError as e:  # npx não encontrado, por exemplo
                    falhas.append(f"{futuros[fut]}: {e}")
                except subprocess.CalledProcessError as e:
                    falhas.append(f"{futuros[fut]}: {e}")
    finally:
        # grava o que deu certo (os que falharam ficam com o hash antigo e voltam na próxima)
        final = {k: man[k] for k in novo if k in man}
        final.update({k: novo[k] for k in feitos})
        man_f.parent.mkdir(parents=True, exist_ok=True)
        man_f.write_text(json.dumps(dict(sorted(final.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if falhas:
        sys.exit("Falha ao enviar mídia para o R2 (confira se o Node/npx está instalado e o wrangler logado; "
                 f"{len(feitos)} enviado(s) ficaram salvos):\n  " + "\n  ".join(falhas[:10]))
    return len(feitos)


def publicar_worker(teste=False):
    """Migrações do D1 e deploy. teste=True: env "teste" (Worker masterclasses-teste e o D1 dele)."""
    srv = ROOT / "servidor"
    sh = sys.platform == "win32"  # npx é .cmd no Windows
    env = ["--env", "teste"] if teste else []
    if not (srv / "node_modules").is_dir():
        executar(["npm", "ci"], cwd=srv, shell=sh)
    executar(["npx", "wrangler", "d1", "migrations", "apply", D1[teste], "--remote", *env], cwd=srv, shell=sh)
    executar(["npx", "wrangler", "deploy", *env], cwd=srv, shell=sh)


def _d1(args):
    """Roda `wrangler d1 execute masterclasses --remote --json ...` e devolve a lista de linhas."""
    r = subprocess.run(["npx", "wrangler", "d1", "execute", "masterclasses", "--remote", "--json", *args],
                       cwd=ROOT / "servidor", capture_output=True, text=True, encoding="utf-8", errors="replace",
                       check=True, shell=(sys.platform == "win32"))
    saida = r.stdout[r.stdout.find("["):]
    return [linha for bloco in json.loads(saida) for linha in (bloco.get("results") or [])]


def ler_edicoes():
    """Edições da caneta guardadas no D1: {pagina: (dados, atualizado)}."""
    out = {}
    for r in _d1(["--command", "SELECT pagina, dados, atualizado FROM edicoes"]):
        try:
            out[r["pagina"]] = (json.loads(r["dados"]), r["atualizado"])
        except (ValueError, KeyError):
            pass
    return out


def gravar_edicoes(paginas):
    """Grava no D1 {pagina: (dados, atualizado_lido ou None)}. Só troca a linha se ninguém mexeu nela
    depois da leitura (mesmo 'atualizado'); página sem linha entra só se continuar sem linha.
    Devolve as páginas que não foram gravadas porque alguém editou no meio."""
    if not paginas:
        return []
    from datetime import datetime, timezone
    agora = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    q = lambda s: "'" + str(s).replace("'", "''") + "'"
    sql = []
    for pg, (dados, lido) in paginas.items():
        d = q(json.dumps(dados, ensure_ascii=False, separators=(",", ":")))
        if lido:
            sql.append(f"UPDATE edicoes SET dados = {d}, atualizado = {q(agora)}, por = NULL "
                       f"WHERE pagina = {q(pg)} AND atualizado = {q(lido)};")
        else:
            sql.append(f"INSERT INTO edicoes (pagina, dados, atualizado, por) VALUES ({q(pg)}, {d}, {q(agora)}, NULL) "
                       f"ON CONFLICT(pagina) DO NOTHING;")
    arq = ROOT / "servidor" / ".edicoes-tmp.sql"
    arq.write_text("\n".join(sql) + "\n", encoding="utf-8")
    try:
        _d1(["--file", arq.name, "--yes"])
    finally:
        arq.unlink(missing_ok=True)
    depois = ler_edicoes()
    return [pg for pg in paginas if pg not in depois or depois[pg][1] != agora]


def _whoami():
    try:
        r = subprocess.run(["npx", "wrangler", "whoami"], cwd=ROOT / "servidor", capture_output=True, text=True,
                           encoding="utf-8", errors="ignore", timeout=60, shell=(sys.platform == "win32"))
    except Exception:
        return False
    saida = (r.stdout or "") + (r.stderr or "")
    return r.returncode == 0 and "not authenticated" not in saida.lower()


def pronto(executar_whoami=None):
    """True se há wrangler.jsonc preenchido e o wrangler está logado. Nunca trava (timeout)."""
    try:
        cfg = ROOT / "servidor" / "wrangler.jsonc"
        if not cfg.is_file() or "PREENCHER" in cfg.read_text(encoding="utf-8"):
            return False
        return bool((executar_whoami or _whoami)())
    except Exception:
        return False


def aviso_repo_publico(rodar=None):
    """Aviso de uma linha se o repositório do GitHub ainda é público (o conteúdo vaza por lá).
    Qualquer falha do gh é ignorada; nunca trava a publicação."""
    try:
        r = (rodar or (lambda: subprocess.run(
            ["gh", "api", "repos/ViniCabral06/masterclasses", "--jq", ".private"], capture_output=True,
            text=True, timeout=20)))()
        if r.returncode == 0 and r.stdout.strip() == "false":
            return ("AVISO: o repositório do GitHub ainda é público (e o GitHub Pages pode estar no ar): "
                    "o conteúdo pago continua aberto. Veja 'Antes de abrir para alunos' no CLAUDE.md.")
    except Exception:
        pass
    return None
