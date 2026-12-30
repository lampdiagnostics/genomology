# The library: sources and licences

## lambda.json: Enterobacteria phage lambda

- **Sequence and genes**: NCBI RefSeq **NC_001416.1**, *Enterobacteria phage lambda, complete genome* (48,502 bp; 73 CDS, 26 on the reverse strand). NCBI sequence records are in the public domain. Fetched from NCBI itself (E-utilities efetch, `rettype=gbwithparts`) on 29 December 2026.
- Built with `python3 -I scripts/build_lambda.py NC_001416.1.gb > public/library/lambda.json`.
- The genome is linear with cohesive ends in the virus particle and closes into a circle in the cell; the viewer shows the circle. It is here because it has genes on both strands.
