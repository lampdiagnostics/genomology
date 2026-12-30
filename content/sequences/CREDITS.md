# Sequences: sources and licences

## phix-illumina.json: PhiX174, Illumina's sequencing control

- **Genes** (names, products, coordinates): NCBI RefSeq **NC_001422.1**, *Escherichia phage phiX174, complete genome*. NCBI sequence records are in the public domain.
- **Sequence**: Illumina's PhiX control reference (the PhiX genome used to align the control reads of every Illumina run; distributed with Illumina's iGenomes). It is NC_001422.1 with five single-base differences, recorded in the file's `differencesFromRefSeq`: 587 G→A, 833 G→A, 2731 A→G, 2793 C→T, 2811 C→T.
- Built with `python3 -I scripts/build_phix.py NC_001422.1.gb phix_illumina.fa > content/sequences/phix-illumina.json`. The copies used for 0.1.0 came from public GitHub mirrors of both files (NC_001422.1 GenBank; `phix174_ill.ref.fa`); check against NCBI and Illumina before relying on them.
- The genome is single-stranded and circular in the virus particle; the viewer shows it as the double-stranded replicative form.

## lambda.json: Enterobacteria phage lambda

- **Sequence and genes**: NCBI RefSeq **NC_001416.1**, *Enterobacteria phage lambda, complete genome* (48,502 bp; 73 CDS, 26 on the reverse strand). NCBI sequence records are in the public domain. Fetched from NCBI itself (E-utilities efetch, `rettype=gbwithparts`) on 29 December 2026.
- Built with `python3 -I scripts/build_lambda.py NC_001416.1.gb > content/sequences/lambda.json`.
- The genome is linear with cohesive ends in the virus particle and closes into a circle in the cell; the viewer shows the circle. It is here because it has genes on both strands.
