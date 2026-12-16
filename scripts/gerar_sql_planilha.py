"""Gera SQL de carga inicial a partir da planilha "Base de Dados - Pesquisadores".

Uso: python scripts/gerar_sql_planilha.py caminho/planilha.xlsx > carga.sql
O SQL é idempotente (upsert): rodar de novo atualiza sem duplicar.
A aplicação web faz a mesma importação pela tela de upload; este script serve para a carga inicial.
"""
import re
import sys
import unicodedata

import openpyxl


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().lower()


def q(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return "null"
    return "'" + str(v).strip().replace("'", "''") + "'"


def arr(items):
    items = [i for i in items if i]
    if not items:
        return "'{}'::text[]"
    return "array[" + ",".join(q(i) for i in items) + "]::text[]"


def lattes_id(url):
    m = re.search(r"(\d{16})", url or "")
    return m.group(1) if m else None


def main(path):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    out = ["begin;"]

    tax = [r for r in list(wb["Taxonomia"].iter_rows(values_only=True))[1:] if r[0]]
    vals = []
    for ordem, (nome, escopo, termos, obs) in enumerate(tax, start=1):
        termos_l = [t.strip() for t in (termos or "").split(";") if t.strip()]
        vals.append(f"({q(nome)},{q(escopo)},{arr(termos_l)},{q(obs)},{ordem})")
    out.append(
        "insert into public.areas_competencia (nome, escopo, termos_busca, observacao_matching, ordem) values\n"
        + ",\n".join(vals)
        + "\non conflict (nome) do update set escopo = excluded.escopo, termos_busca = excluded.termos_busca, "
        "observacao_matching = excluded.observacao_matching, ordem = excluded.ordem;"
    )

    cols = ["codigo_planilha", "nome", "nome_normalizado", "instituicao", "email", "formacao", "areas_principais",
            "subcompetencias", "metodos_tecnologias", "dominios_aplicacao", "evidencias", "potencial_lideranca",
            "complementaridades", "confianca_perfil", "orcid", "lattes_id", "lattes_url", "fontes_adicionais", "observacoes"]
    vals = []
    for r in list(wb["Perfis"].iter_rows(values_only=True))[1:]:
        if not r[1]:
            continue
        (cod, nome, inst, email, form, areas, sub, met, dom, evid, lid, comp, conf, orcid, lattes, fontes, obs) = r[:17]
        fontes_l = [f.strip() for f in (fontes or "").split(";") if f.strip()]
        email = (email or "").strip().lower() or None
        vals.append(
            f"({int(cod)},{q(nome)},{q(norm(nome))},{q(inst)},{q(email)},{q(form)},{q(areas)},{q(sub)},{q(met)},"
            f"{q(dom)},{q(evid)},{q(lid)},{q(comp)},{q(conf)},{q(orcid)},{q(lattes_id(lattes))},{q(lattes)},"
            f"{arr(fontes_l)},{q(obs)})"
        )
    upd = ", ".join(f"{c} = excluded.{c}" for c in cols[1:])
    out.append(f"insert into public.pesquisadores ({', '.join(cols)}) values\n" + ",\n".join(vals)
               + f"\non conflict (codigo_planilha) do update set {upd};")

    matriz = list(wb["Matriz Competências"].iter_rows(values_only=True))
    cab = matriz[0]
    areas_cols = [(i, c) for i, c in enumerate(cab)
                  if c and i >= 2 and c not in ("Confiança do perfil", "Escala", "Interpretação")]
    vals = []
    for r in matriz[1:]:
        if not r[0] or not r[1]:
            continue
        for i, area in areas_cols:
            v = r[i]
            if v is None or str(v).strip() == "":
                continue
            vals.append(f"({int(r[0])},{i - 1},{int(v)})")
    nomes = ",".join(f"({i - 1},{q(c)})" for i, c in areas_cols)
    out.append(
        "insert into public.pesquisador_competencias (pesquisador_id, area_id, score, origem)\n"
        "select p.id, a.id, v.score, 'planilha'\n"
        f"from (values {','.join(vals)}) as v(cod, col, score)\n"
        f"join (values {nomes}) as n(col, nome) on n.col = v.col\n"
        "join public.pesquisadores p on p.codigo_planilha = v.cod\n"
        "join public.areas_competencia a on a.nome = n.nome\n"
        "on conflict (pesquisador_id, area_id) do update set score = excluded.score, origem = 'planilha'\n"
        "where public.pesquisador_competencias.origem <> 'manual';"
    )
    out.append("commit;")
    print("\n".join(out))


if __name__ == "__main__":
    main(sys.argv[1])
