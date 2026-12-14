# Roadmap and to-do lists

To-do lists by version. Everything not done is here. Changes collect on the `dev` branch; a version ships to the website when it is merged to `main` and tagged (CLAUDE.md rule 9).

## 0.1.0 — done (3 November 2026)

- [x] The helix: B-DNA fiber model atom by atom; PhiX174 (Illumina's control) as the default; move toward 5′ or 3′, round and round on a circle; width and height zoom; roll; Atoms → Base pairs → Sequence → Genes; wireframe skeleton under round balls; three themes; round and full window; phones.
- [x] Open source files: Apache 2.0 code with a NOTICE, CC BY 4.0 docs, the name as a trademark.
- [x] Deploy files: `wrangler.jsonc`, `public/_headers`, `robots.txt`, favicon, CI.
- [x] Tagged `v0.1.0` in `~/genomology` (not yet pushed).

## 0.2.0 — to-do list: ends with the public beta on genomology.org

0.2.0 is whatever we change on `dev` between now and the launch, then the steps below, in order. The version ends when genomology.org is live. The owner approves anything that publishes, changes an account or touches DNS, and types every password and token.

### Changes on `dev` before the launch
- [ ] The changes we make together (listed in CHANGELOG.md under Unreleased as they land).
- [x] On branch `beta-0.2.0` (12 Dec 2026, for the owner to try before it joins `dev`): condensed controls as sp4cetime's, chosen lines under the title, solid atoms, Option + drag to turn, FASTA/FASTQ drop with stacked contigs (brought forward from 0.3.0), About this beta, the link preview.
- [ ] Beta basics, as sp4cetime had them at its launch: an "About this beta" note in ? How to (what it is, how true it is, privacy: no cookies, anonymous page counts), feedback address hello@genomology.org, a link preview image (`public/og.png`, `og:image` and `twitter:image` on genomology.org), no public source maps.
- [x] Canonical address and link tags point at **genomology.org** (`index.html`).
- [ ] Pre-launch review for bugs; fixes in CHANGELOG.md.
- [ ] Check on a laptop, a phone and a tablet (Safari, Chrome, Firefox): every level, themes, round and full, roll, keys, touch, reduced motion; frame rate at the Atoms level.

### Shipping 0.2.0
1. [ ] **Release.** Move Unreleased in CHANGELOG.md under 0.2.0; bump `package.json` to 0.2.0; merge `dev` into `main`; tag `v0.2.0`.
2. [ ] **GitHub.** Create `lampdiagnostics/genomology` (public, empty); from the Mac: `git remote add origin https://github.com/lampdiagnostics/genomology.git`, `git push -u origin main dev`, `git push origin v0.1.0 v0.2.0`. Check CI passes. Optional: give Claude's GitHub app access to this repository only. Releases for v0.1.0 and v0.2.0 on the Releases page.
3. [ ] **Cloudflare Worker.** Workers & Pages → Create → import `genomology`; production branch `main`; build `npm run build`, deploy `npx wrangler deploy`, variable `NODE_VERSION=22`. Check the temporary address genomology.lampdiagnostics.workers.dev. Decide on builds of `dev` (preview addresses only) or turn them off.
4. [ ] **Domain.** Add genomology.org to Cloudflare (change its nameservers at the registrar if it is not there yet); attach `genomology.org` and `www.genomology.org` to the Worker as custom domains; HTTPS is automatic.
5. [ ] **Other domains.** Add genomology.com and genomology.ai to Cloudflare and redirect them (and their `www`) permanently to `https://genomology.org`, keeping the path: a Redirect Rule per zone (or one Bulk Redirect list), status 301. Same as sp4cetime.com and .ai → sp4cetime.org.
6. [ ] **Page counts.** Cloudflare Web Analytics on genomology.org (anonymous, no cookies), said so in About this beta.
7. [ ] **Email.** Cloudflare Email Routing: hello@genomology.org forwards to the owner's inbox (rule, destination, the DNS records, verify the inbox).
8. [ ] **Check the live site** on genomology.org and through each redirect (.com, .ai, www), on a laptop and a phone.
9. [ ] **Announce** to a small group alongside sp4cetime (link from sp4cetime's About, and the other way), with a short recording.

## 0.3.0 — your own sequences

- [x] Open a FASTA or FASTQ file by dropping it (done in 0.2.0).
- [x] GenBank and GFF annotation by dropping the file (done in 0.2.0).
- [ ] Paste a sequence. A Sequence menu in the bottom-left box (sp4cetime's SPACE corner). Validated like themes; kept in the browser (IndexedDB) and as files.
- [ ] A few bundled examples: pUC19 (circular plasmid), lambda (linear, 48.5 kb), a human gene (e.g. HBB with its exons and introns), the E. coli genome (4.6 Mb: needs tiled composition and lazy loading).
- [ ] Search for a short sequence (and its reverse complement); jump between hits.

## On the list

### Reading it
- [ ] Codons and reading frames: the three frames on each strand as amino-acid letters under the genes; start and stop codons marked.
- [ ] Proteins under their genes; features other than genes (promoters, origins, repeats).
- [ ] GC content and skew as a line along the band.

### Capture and paths (from sp4cetime)
- [ ] Capture: P screenshot, G GIF, V video, watermarked.
- [ ] Paths: Return to set START, POINT 1 …, flights between points; `.sp4ce.json` points with a sequence position (the same file format family).
- [ ] A live link for screen savers (`genomology.org/?live`).

### Later
- [ ] Truer geometry: sequence-dependent step parameters (twist, roll, slide) from a published table; A-DNA and Z-DNA; bending and supercoiling for circular DNA; hydrogens.
- [ ] Space-filling (van der Waals) and element (CPK) colouring as Elements toggles.
- [ ] **Fly mode** (3D, Three.js, lazy-loaded) along and around the molecule, as in sp4cetime: only if the owner sees a point.
- [ ] Genomology as sp4cetime's **Cellular** mode on the shared spheres model (sp4cetime docs/SPHERES.md).

## The human genome (decided 13 December 2026; nothing here is built)

The owner's decisions: hold **T2T-CHM13** as the one human reference; show any other human genome as its **differences** from that reference; **convert** positions to and from GRCh38.

In order:

1. **Pack sequence at 2 bits a base** in memory (with a mask for N), and raise the file limit, so that one chromosome opens from a local file. No server.
2. **The model's chromosomes from T2T-CHM13**: done for the lengths (UCSC hs1, 13 December 2026). Centromere places are still GRCh38's approximate ones carried over in proportion; take them from the assembly's own annotation.
3. **Windows, not the whole**: the sequence becomes a source asked for the stretch in view; summaries at several resolutions are prepared once, outside the app, for the zoomed-out levels. A stretch not yet arrived is drawn as unknown.
4. **Hosting** of the packed reference and its summaries beside genomology.org, fetched by byte range. Needs the owner's word: it is a deployment.
5. **Differences**: read a variant file (VCF) against the reference and draw the person's genome as the reference with their differences laid on it. Each file's reference is recorded; GRCh38 files are converted with a chain file, and what does not convert is counted and said.

Open: large rearrangements do not fit "differences from one line of sequence" well; a pangenome graph is the field's answer and is not planned here.
