# Recovery of shared fluorescence fluctuations

This is an exploratory secondary analysis. Four spatial modes and one frequency-domain shrinkage rule were chosen on a separate 158 Hz GCaMP6 development movie. The original local-window correction did not meet its acceptance rules and was discarded. Its replacement reduced centered cell-trace RMSE on that development movie from 14.144 to 13.206. Selection never used an electrical recording. The six study movies were first assessed with the original network. The new method was fixed on the separate development example and replayed unchanged on all six. These observations do not constitute a new independent cohort.

The table uses identical animals in all arms for each row. Positive gains favor the correction. The learned column compares it with the best of the six comparator models, each with linear and cubic midpoint synthesis. The raw column compares it with the better raw interpolation. The machine-readable output gives the reference methods and paired intervals for each comparison.

| Endpoint | Animals | Original | Corrected | Improved | Gain over best learned | Gain over best raw |
|---|---:|---:|---:|---:|---:|---:|
| Image PSNR (dB) | 6 | 16.27359 | 16.27582 | 6/6 | +0.02628 | +0.43884 |
| Change correlation | 6 | 0.03268 | 0.04721 | 6/6 | +0.02901 | +0.03562 |
| Image RMSE | 6 | 188.19812 | 188.14712 | 6/6 | +0.89603 | +41.99098 |
| Isolated spikes · peak error | 2 | 0.76226 | 0.69902 | 2/2 | -0.10046 | -0.63561 |
| Isolated spikes · rise error ms | 0 | — | — | — | — | — |
| Isolated spikes · leakage | 2 | 0.45477 | 0.45233 | 1/2 | -0.17263 | -0.38453 |
| Isolated spikes · waveform corr | 2 | 0.82880 | 0.84431 | 1/2 | -0.02749 | -0.10078 |
| Train onsets · relative onset mse | 4 | 0.34232 | 0.32911 | 3/4 | +0.06103 | +0.06380 |
| Train onsets · peak error | 4 | 0.39935 | 0.34955 | 4/4 | -0.08177 | -0.27325 |
| Train onsets · rise error ms | 3 | 7.49449 | 6.20742 | 1/3 | -0.65488 | -3.56547 |
| Train onsets · leakage | 4 | 0.16675 | 0.16184 | 3/4 | -0.00422 | -0.11977 |
| Train onsets · waveform corr | 4 | 0.92379 | 0.93365 | 3/4 | +0.01901 | -0.03346 |

The six-image comparison is informative about withheld optical samples. The smaller event subsets cannot establish population-level superiority, and response timing can still be less accurate than direct interpolation of the raw recordings. The calibration changes only predicted low-dimensional signal components. It does not add samples to the acquisition.

Data are from [Márton Rózsa, DANDI 000362](https://dandiarchive.org/dandiset/000362/draft) and the development example from [Ledochowitsch et al., DANDI 000048](https://dandiarchive.org/dandiset/000048/draft). Both archive records specify [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). All transformations and scores here were computed for this study.
