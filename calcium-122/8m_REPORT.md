# Transfer from jGCaMP8f to a separately held-out jGCaMP8m group

The correction was fixed on a separate pilot before inspecting this indicator. Three previously unused mice each contribute one recording. Every method used the same recorded even frames. Only the workstation scoring step read the omitted noisy frames, the electrode labels and the cell mask. The models and updates were locked before that step on each recording. No tuning used this group.

## Two prespecified comparisons

Differences are four-mode minus direct MidSpot. Higher spatial frame-change correlation and lower centered soma trace RMSE are desirable. The equal-weight means describe three mice from one archive. Individual image frames are repeated observations.

| Mouse | Direct change r | Updated change r | Difference | Direct soma RMSE | Updated soma RMSE | Difference |
|---|---:|---:|---:|---:|---:|---:|
| ANM472180 | 0.03146 | 0.05840 | +0.02693 | 26.10154 | 26.58386 | +0.48232 |
| ANM472179 | 0.06776 | 0.10457 | +0.03681 | 21.77170 | 28.05988 | +6.28818 |
| ANM479115 | 0.02429 | 0.04049 | +0.01620 | 16.95664 | 17.44715 | +0.49051 |
| Mean | 0.04117 | 0.06782 | +0.02665 | 21.60996 | 24.03030 | +2.42034 |

images_corr improved in 3 of three animals. The average signed gain was +0.02665 with a descriptive paired bootstrap range of [+0.01620, +0.03681]. Positive signed gains favor the update.

optical_centered_rmse improved in 0 of three animals. The average signed gain was -2.42034 with a descriptive paired bootstrap range of [-6.28818, -0.48232]. Positive signed gains favor the update.

## All controls

The same 24,384 images enter every image score. The series originates at approximately 122 Hz. Only about 61 frames per second were presented to each network. Both linear and natural cubic reconstruction of each control use those same observation times. Image PSNR uses the same affine calibration procedure per method. Image and soma errors are in acquisition units. Trace RMSE removes only the temporal mean.

| Method | PSNR (dB) | Image RMSE | Change r | Soma RMSE | Trace r |
|---|---:|---:|---:|---:|---:|
| Direct | 16.18298 | 274.26076 | 0.04117 | 21.60996 | 0.80604 |
| Four-mode | 16.18794 | 274.10529 | 0.06782 | 24.03030 | 0.77075 |
| Raw linear | 15.62907 | 334.77776 | 0.02448 | 24.67617 | 0.75036 |
| Raw cubic | 15.56830 | 362.22100 | 0.02081 | 26.71735 | 0.71830 |
| DeepCAD-RT linear | 16.14159 | 276.02020 | 0.02819 | 21.84283 | 0.79760 |
| DeepCAD-RT cubic | 16.14110 | 276.03594 | 0.02799 | 21.84280 | 0.79757 |
| SUPPORT linear | 16.15722 | 275.66192 | 0.03757 | 22.74986 | 0.78230 |
| SUPPORT cubic | 16.15607 | 275.69887 | 0.03372 | 22.78062 | 0.78166 |
| DeepSeMi linear | 16.12943 | 276.45065 | 0.03620 | 22.63428 | 0.78729 |
| DeepSeMi cubic | 16.11947 | 276.85046 | 0.03322 | 22.72824 | 0.78575 |
| SRDTrans linear | 16.13941 | 275.86164 | 0.03047 | 22.07530 | 0.79295 |
| SRDTrans cubic | 16.13862 | 275.88793 | 0.02996 | 22.07704 | 0.79291 |
| FAST linear | 16.13788 | 275.74199 | 0.02691 | 21.92557 | 0.79651 |
| FAST cubic | 16.13723 | 275.76139 | 0.02619 | 21.92585 | 0.79642 |
| DeepInterp linear | 16.13701 | 276.14021 | 0.01088 | 22.19430 | 0.79035 |
| DeepInterp cubic | 16.13456 | 276.22107 | 0.00841 | 22.29065 | 0.78845 |

## Spike-triggered measurements

Ten isolated spikes are required for the primary response estimate. The supplementary train analysis requires at least five qualifying onsets. All arms must provide a value for a shared comparison. A missing crossing remains unavailable. The electrical trace defines event times. The optical target is the recorded noisy fluorescence. A train response cannot establish separation of individual spikes.

| Mouse | Isolated spikes | Train onsets | Mask offset (px) |
|:--|--:|--:|--:|
| ANM472180 | 9 | 11 | [0, 0] |
| ANM472179 | 17 | 24 | [0, 1] |
| ANM479115 | 4 | 6 | [0, 0] |

| Outcome | Matched mice | Direct | Updated | Best learned control | Best raw |
|---|---:|---:|---:|---|---|
| isolated_peak_error | 1 | 0.44706 | 0.46139 | DeepSeMi cubic 0.39463 | Raw linear 0.00190 |
| isolated_waveform_corr | 1 | 0.96502 | 0.94283 | DeepSeMi cubic 0.98015 | Raw linear 0.98417 |
| isolated_rise_error_ms | 0 | — | — | — | — |
| isolated_leakage | 1 | 0.23734 | 0.14050 | DeepSeMi cubic 0.27353 | Raw cubic 0.00759 |
| train_relative_onset_mse | 3 | 0.11624 | 0.12119 | DeepSeMi cubic 0.13971 | Raw linear 0.07009 |
| train_peak_error | 3 | 0.28678 | 0.27317 | DeepSeMi cubic 0.33563 | Raw cubic 0.06620 |
| train_waveform_corr | 3 | 0.97670 | 0.97081 | DeepSeMi cubic 0.96416 | Raw linear 0.98516 |
| train_rise_error_ms | 3 | 3.66725 | 4.79870 | DeepSeMi cubic 1.46369 | Raw linear 0.48163 |
| train_leakage | 3 | 0.20936 | 0.17797 | DeepSeMi cubic 0.27862 | Raw cubic 0.09375 |

All animal-by-method values are in measurements.csv. The coverage file lists missing values and exclusions. The paired JSON uses 10,000 matched bootstrap draws and reselects the strongest comparator per draw. Its sign-flip statistics are descriptive. With only three animals, sampling uncertainty is substantial. The mask was supplied for motion-corrected data, while these intensity values come from raw acquisitions. These results are separate from the six jGCaMP8f recordings and do not establish a gain in actual resolving power.

Source data are from Márton Rózsa, DANDI 000362 (2022), [raw jGCaMP8 recordings](https://dandiarchive.org/dandiset/000362/draft), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected crops, generated predictions and performed the measurements.
