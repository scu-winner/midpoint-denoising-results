# MidSpot: project page

Self-supervised denoising of microscopy movies and volumes from the noisy recording alone. Each frame is restored from the frames before and after it, aligned to their common midpoint.

Page: https://scu-winner.github.io/midpoint-denoising-results/

| Path | Content |
| --- | --- |
| `index.html`, `assets/` | the page (plain HTML, CSS and one JavaScript module, no build step) |
| `data/site.json` | numbers behind the charts and the ablation tables |
| `data/delay_calibration.json` | what the delay measure reads for known delays, and the check of the NAOMi verdict |
| `data/gap_audit.json` | intervals inside one recording for the spine, ATP and fly wing scores, with the check on simulated series |
| `all_ds/manifest.json`, `all_ds/*.webp` | results table, dataset sheets and method panels |
| `proofs/` | visual comparisons of the ablation section |
| `paper_figs/`, `si_figs/`, `videos/` | manuscript figures, supplementary figures, comparison videos |
| `explorer.html` | region-by-region traces for four recordings, with earlier versions of the model |

All methods were trained on the recording they are scored on. References are used for scoring only.
