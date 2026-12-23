# Fast calcium imaging with independent electrical timing

There are six distinct animals in this comparison. Each recording contributes one movie. Input images were acquired at about 122 Hz, and training used only the even stream. Models estimate the bracketed odd frames from recorded images about 16.4 ms apart. All methods were frozen before reading those images or the electrical timestamps for evaluation.

| Recording | Scored frames | Isolated spikes | Trains | Mean-image offset (px) |
|---|---:|---:|---:|---|
| ANM471994 | 8,128 | 13 | 16 | [1, 0] |
| ANM478342 | 8,128 | 27 | 30 | [0, 0] |
| ANM478349 | 8,128 | 55 | 89 | [1, -2] |
| ANM478407 | 8,128 | 1 | 6 | [0, 0] |
| ANM478410 | 8,128 | 1 | 1 | [0, 0] |
| ANM478411 | 8,128 | 4 | 4 | [0, 0] |

The offset is the measured peak of the registration check. The fixed cell mask has not been moved after inspecting the data. The primary event analysis requires at least ten isolated spikes. A supplementary analysis counts onsets of spike trains after a 250 ms quiet period. Its five-train criterion was set after inspecting the first movie. It is exploratory, particularly for ANM478407. Neither the detector exposure nor the temporal separation of individual electrical spikes can be inferred from the interpolated grid.

## Omitted frames

| Endpoint | Animals | MidSpot | Best learned comparator | Signed gain, 95% interval | Best raw interpolation | Gain over raw |
|---|---:|---:|---|---|---|---:|
| Image PSNR (dB) | 6 | 16.2736 | SUPPORT linear 16.2495 | +0.0241 [+0.0198, +0.0268] | Raw linear 15.8370 | +0.4366 |
| Correlation of changes | 6 | 0.0327 | SRDTrans linear 0.0182 | +0.0145 [+0.0048, +0.0287] | Raw linear 0.0116 | +0.0211 |
| Uncalibrated RMSE | 6 | 188.1981 | FAST linear 189.0432 | +0.8450 [+0.7056, +0.9612] | Raw linear 230.1381 | +41.9400 |

## Isolated spikes

| Endpoint | Animals | MidSpot | Best learned comparator | Signed gain, 95% interval | Best raw interpolation | Gain over raw |
|---|---:|---:|---|---|---|---:|
| Absolute relative peak error | 2 | 0.7623 | DeepInterp cubic 0.5986 | -0.1637 [-0.1834, -0.1637] | Raw linear 0.0634 | -0.6988 |
| Half-rise error (ms) | 0 | — | Insufficient matches | — | — | — |
| Pre-event excursion | 2 | 0.4548 | DeepSeMi cubic 0.2797 | -0.1751 [-0.2865, -0.1649] | Raw cubic 0.0678 | -0.3870 |
| Waveform correlation | 2 | 0.8288 | DeepSeMi cubic 0.8718 | -0.0430 [-0.0835, -0.0025] | Raw linear 0.9451 | -0.1163 |

## Train onsets, exploratory

| Endpoint | Animals | MidSpot | Best learned comparator | Signed gain, 95% interval | Best raw interpolation | Gain over raw |
|---|---:|---:|---|---|---|---:|
| Relative onset MSE | 4 | 0.3423 | DeepInterp cubic 0.3901 | +0.0478 [-0.0192, +0.0897] | Raw linear 0.3929 | +0.0506 |
| Absolute relative peak error | 4 | 0.3993 | DeepSeMi cubic 0.2678 | -0.1316 [-0.3054, +0.0627] | Raw cubic 0.0763 | -0.3230 |
| Half-rise error (ms) | 3 | 7.4945 | FAST cubic 5.5525 | -1.9419 [-9.8028, +2.7852] | Raw cubic 2.6419 | -4.8525 |
| Pre-event excursion | 4 | 0.1668 | DeepSeMi cubic 0.1576 | -0.0091 [-0.0978, +0.0744] | Raw cubic 0.0421 | -0.1247 |
| Waveform correlation | 4 | 0.9238 | DeepSeMi cubic 0.9146 | +0.0092 [-0.0253, +0.0449] | Raw linear 0.9671 | -0.0433 |

Positive gain favors MidSpot. For each endpoint use only animals with a defined estimate in every arm. The CSV files retain every usable arm value and specify exclusions. Nonpositive peaks invalidate relative peak and half-rise measurements. The recorded odd images contain noise. PSNR uses a whole-recording affine calibration for all methods. The uncalibrated RMSE and per-frame correlation of changes provide complementary checks.

Within each of 10,000 paired bootstrap draws the strongest of 12 learned combinations and the strongest simple interpolation are reselected separately. The group estimate averages over animals. Inference is conditional on these recordings, with no correction for multiple outcomes. The JSON includes exploratory exact sign-flip results for the point-estimate comparator.

Source data are credited to [Márton Rózsa, 2022, DANDI 000362](https://dandiarchive.org/dandiset/000362/draft), available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [indicator paper](https://doi.org/10.1038/s41586-023-05828-9). Cropping, splitting, denoising, interpolation, benchmarking and uncertainty calculations are new analyses.
