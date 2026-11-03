#!/usr/bin/env python3
"""Build content/sequences/phix-illumina.json, the default sequence.

Usage: python3 -I scripts/build_phix.py NC_001422.1.gb phix_illumina.fa > content/sequences/phix-illumina.json

Inputs:
  NC_001422.1.gb   GenBank record of Escherichia phage phiX174 (NCBI RefSeq, public domain).
  phix_illumina.fa Illumina's PhiX control reference (iGenomes PhiX), the same genome with
                   five single-base differences from NC_001422.1.
Genes are taken from the CDS features of the GenBank record; the sequence from Illumina's
reference, so the viewer shows what a sequencing run's control library actually is.
"""
import json, re, sys

NAMES = {  # GenBank products -> the classic phiX174 gene letters, by start
    3981: "A", 4497: "A*", 5075: "B", 51: "K", 133: "C", 390: "D",
    568: "E", 848: "J", 1001: "F", 2395: "G", 2931: "H",
}

def fasta(path):
    return "".join(l.strip() for l in open(path) if not l.startswith(">")).upper()

gb = open(sys.argv[1]).read()
ref = "".join(re.sub(r"[\d\s]", "", l) for l in gb.split("\nORIGIN")[1].split("//")[0].splitlines()).upper()
seq = fasta(sys.argv[2])
assert len(seq) == len(ref) == 5386, (len(seq), len(ref))
assert set(seq) <= set("ACGT")
diffs = [{"pos": i + 1, "refseq": ref[i], "illumina": seq[i]} for i in range(len(ref)) if ref[i] != seq[i]]

feats = gb.split("\nFEATURES")[1].split("\nORIGIN")[0]
genes = []
for m in re.finditer(r"\n     CDS             (\S+)((?:\n                     .*)*)", feats):
    loc, body = m.group(1), m.group(2).replace("\n                     ", " ")
    segs = [[int(a), int(b)] for a, b in re.findall(r"(\d+)\.\.(\d+)", loc)]
    product = re.search(r'/product="([^"]+)"', body).group(1)
    protein = re.search(r'/protein_id="([^"]+)"', body)
    genes.append({
        "name": NAMES[segs[0][0]],
        "product": product,
        "strand": -1 if loc.startswith("complement") else 1,
        "segments": segs,
        **({"protein_id": protein.group(1)} if protein else {}),
    })

json.dump({
    "schema": 1,
    "name": "PhiX174",
    "title": "PhiX174 · Illumina PhiX control",
    "description": "Bacteriophage phiX174, the control library Illumina spikes into sequencing runs. Circular, single-stranded in the virus; shown here as the double-stranded replicative form.",
    "source": "NCBI RefSeq NC_001422.1 (genes); Illumina PhiX reference (sequence)",
    "circular": True,
    "differencesFromRefSeq": diffs,
    "genes": genes,
    "bases": seq,
}, sys.stdout, indent=1)
print()
