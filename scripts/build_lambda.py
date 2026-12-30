#!/usr/bin/env python3
"""Build public/library/lambda.json, the second model sequence (fetched when chosen).

Usage: python3 -I scripts/build_lambda.py NC_001416.1.gb > public/library/lambda.json

Input: the GenBank record of Enterobacteria phage lambda, NCBI RefSeq NC_001416.1 (public
domain), fetched from NCBI:
  https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_001416.1&rettype=gbwithparts&retmode=text
Sequence and genes (the record's CDS features) are both taken from it. Lambda has genes on both
strands, which PhiX174 has not: it is here so that reverse-strand genes can be seen and tested.
"""
import json, re, sys

gb = open(sys.argv[1]).read()
seq = "".join(re.sub(r"[\d\s]", "", l) for l in gb.split("\nORIGIN")[1].split("//")[0].splitlines()).upper()
assert len(seq) == 48502, len(seq)
assert set(seq) <= set("ACGT")

feats = gb.split("\nFEATURES")[1].split("\nORIGIN")[0]
genes = []
for m in re.finditer(r"\n     CDS             (\S+(?:\n                     [^/\s]\S*)*)((?:\n                     .*)*)", feats):
    loc = re.sub(r"\s+", "", m.group(1))
    body = re.sub(r"\n\s+", " ", m.group(2))
    segs = [[int(a), int(b)] for a, b in re.findall(r"(\d+)\.\.(\d+)", loc)]
    assert segs, loc
    def q(key):
        r = re.search(r'/%s="([^"]+)"' % key, body)
        return r.group(1) if r else None
    name = q("gene") or q("locus_tag") or "gene %d" % (len(genes) + 1)
    gene = {"name": name, "product": q("product") or "", "strand": -1 if loc.startswith("complement") else 1, "segments": segs}
    if q("protein_id"):
        gene["protein_id"] = q("protein_id")
    genes.append(gene)

json.dump({
    "schema": 1,
    "name": "Lambda",
    "title": "Lambda · Enterobacteria phage lambda",
    "description": "Bacteriophage lambda of Escherichia coli, the classic temperate phage. Linear with cohesive ends in the virus particle; it closes into a circle in the cell, as it is shown here. Genes lie on both strands.",
    "source": "NCBI RefSeq NC_001416.1 (sequence and genes)",
    "circular": True,
    "genes": genes,
    "bases": seq,
}, sys.stdout, ensure_ascii=False, indent=None, separators=(",", ":"))
sys.stdout.write("\n")
