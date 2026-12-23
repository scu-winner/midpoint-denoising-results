# jGCaMP8f sensitivity to training duration

Each of six baseline ports received 5,000 optimizer updates for each of six mice. An optimizer hook counted every update. The original direct predictions have been retained. The earlier baseline budgets ranged from 450 to 700 steps. Equal numbers of updates do not imply equal compute, batch size or training time. The training-duration check was added after inspection of the initial results.

Each endpoint uses all methods on the same animals. Higher PSNR and correlations, and lower errors and leakage, are desirable. Each positive difference in the table favors direct midpoint prediction. The combined comparison includes both training durations and both interpolation rules. It selects the strongest mean, then repeats the selection within each paired bootstrap sample of animals. The raw controls are given separately.

| Outcome | n | Direct | Best at 5,000 | Gain | Best across budgets | Gain [95% interval] | Best raw |
|---|---:|---:|---|---:|---|---:|---|
| images_psnr | 6 | 16.27359 | long_support_linear 16.26420 | +0.00939 | long_support_linear 16.26420 | +0.00939 [+0.00728, +0.01150] | raw_linear 15.83698 |
| images_raw_rmse | 6 | 188.19812 | long_support_linear 188.93656 | +0.73844 | long_support_linear 188.93656 | +0.73844 [+0.64438, +0.82543] | raw_linear 230.13810 |
| images_corr | 6 | 0.03268 | long_support_linear 0.03637 | -0.00369 | long_support_linear 0.03637 | -0.00369 [-0.01750, +0.00573] | raw_linear 0.01159 |
| optical_centered_rmse | 6 | 14.45329 | long_deepinterp_linear 14.68983 | +0.23654 | long_deepinterp_linear 14.68983 | +0.23654 [-0.00805, +0.29643] | raw_linear 16.71804 |
| optical_trace_r | 6 | 0.75766 | long_support_linear 0.75133 | +0.00633 | long_support_linear 0.75133 | +0.00633 [-0.00155, +0.01189] | raw_linear 0.70634 |
| isolated_peak_error | 2 | 0.76226 | long_deepinterp_cubic 0.63827 | -0.12399 | deepinterp_cubic 0.59856 | -0.16370 [-0.22981, -0.16370] | raw_linear 0.06341 |
| isolated_waveform_corr | 2 | 0.82880 | long_fast_cubic 0.75631 | +0.07249 | deepsemi_cubic 0.87180 | -0.04299 [-0.08346, -0.00252] | raw_linear 0.94509 |
| isolated_rise_error_ms | 0 | — | — | — | — | — | — |
| isolated_leakage | 2 | 0.45477 | long_deepcad_cubic 0.37855 | -0.07622 | deepsemi_cubic 0.27971 | -0.17507 [-0.28647, -0.16494] | raw_cubic 0.06781 |
| train_relative_onset_mse | 4 | 0.34232 | long_deepinterp_cubic 0.35975 | +0.01743 | long_deepinterp_cubic 0.35975 | +0.01743 [-0.02201, +0.03151] | raw_linear 0.39291 |
| train_peak_error | 4 | 0.39935 | long_deepinterp_cubic 0.25380 | -0.14555 | long_deepinterp_cubic 0.25380 | -0.14555 [-0.31168, -0.05984] | raw_cubic 0.07630 |
| train_waveform_corr | 4 | 0.92379 | long_deepcad_cubic 0.90121 | +0.02259 | deepsemi_cubic 0.91464 | +0.00916 [-0.02529, +0.03096] | raw_linear 0.96711 |
| train_rise_error_ms | 3 | 7.49449 | long_deepcad_cubic 3.74001 | -3.75447 | long_deepcad_cubic 3.74001 | -3.75447 [-10.76264, -0.26882] | raw_cubic 2.64195 |
| train_leakage | 4 | 0.16675 | long_deepsemi_cubic 0.17865 | +0.01190 | deepsemi_cubic 0.15762 | -0.00913 [-0.11791, +0.07254] | raw_cubic 0.04207 |

## All matched image and whole-trace estimates

| Method | PSNR (dB) | Image RMSE | Change r | Centered soma RMSE | Trace r |
|---|---:|---:|---:|---:|---:|
| midspot | 16.27359 | 188.19812 | 0.03268 | 14.45329 | 0.75766 |
| raw_linear | 15.83698 | 230.13810 | 0.01159 | 16.71804 | 0.70634 |
| raw_cubic | 15.79527 | 249.00576 | 0.00979 | 18.07747 | 0.68380 |
| deepcad_linear | 16.24223 | 189.38105 | 0.01617 | 14.93185 | 0.73910 |
| deepcad_cubic | 16.24195 | 189.38749 | 0.01595 | 14.92877 | 0.73914 |
| support_linear | 16.24954 | 189.22863 | 0.01546 | 15.38477 | 0.73072 |
| support_cubic | 16.24883 | 189.24576 | 0.01365 | 15.38926 | 0.73043 |
| srdtrans_linear | 16.23696 | 189.24973 | 0.01821 | 15.17921 | 0.74137 |
| srdtrans_cubic | 16.23635 | 189.26399 | 0.01790 | 15.18995 | 0.74132 |
| fast_linear | 16.23531 | 189.04315 | 0.01444 | 15.02554 | 0.73914 |
| fast_cubic | 16.23474 | 189.05469 | 0.01391 | 15.02192 | 0.73928 |
| deepsemi_linear | 16.22358 | 190.06032 | 0.01691 | 16.22237 | 0.72028 |
| deepsemi_cubic | 16.21504 | 190.32536 | 0.01549 | 16.29530 | 0.71886 |
| deepinterp_linear | 16.23653 | 189.55386 | 0.00818 | 15.14765 | 0.73111 |
| deepinterp_cubic | 16.23482 | 189.59317 | 0.00665 | 15.20618 | 0.72900 |
| long_deepcad_linear | 16.21619 | 189.76255 | 0.01968 | 21.51871 | 0.66832 |
| long_deepcad_cubic | 16.21582 | 189.76956 | 0.01901 | 21.50903 | 0.66639 |
| long_support_linear | 16.26420 | 188.93656 | 0.03637 | 14.75854 | 0.75133 |
| long_support_cubic | 16.26386 | 188.94507 | 0.03471 | 14.76688 | 0.75086 |
| long_srdtrans_linear | 16.22137 | 189.59254 | 0.01777 | 15.00401 | 0.74241 |
| long_srdtrans_cubic | 16.22101 | 189.60151 | 0.01708 | 14.99806 | 0.74263 |
| long_fast_linear | 16.23615 | 189.00842 | 0.01893 | 14.88839 | 0.74348 |
| long_fast_cubic | 16.23555 | 189.02188 | 0.01864 | 14.87910 | 0.74378 |
| long_deepsemi_linear | 16.19070 | 191.03972 | 0.01625 | 21.12758 | 0.63891 |
| long_deepsemi_cubic | 16.16788 | 191.95755 | 0.01428 | 21.51068 | 0.63407 |
| long_deepinterp_linear | 16.25576 | 189.12900 | 0.02509 | 14.68983 | 0.74887 |
| long_deepinterp_cubic | 16.25496 | 189.14760 | 0.02299 | 14.73102 | 0.74758 |

The long prefix identifies the 5,000-step ports. The 48,768 noisy withheld images represent repeated measurements of six animals. Isolated responses require ten events. Train responses require five onsets. Outcomes with fewer than two matched animals have no group comparison. All scores and reasons for exclusion remain in the two CSV files. The image test cannot establish electrical spike resolution.

Source data are from Márton Rózsa, DANDI 000362 (2022), [raw jGCaMP8 recordings](https://dandiarchive.org/dandiset/000362/draft), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cropping, predictions and analysis are our work.
