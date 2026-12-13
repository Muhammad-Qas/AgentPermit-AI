# Behavioral risk model

## Intended use

Estimate unusual behavior for a policy-eligible request within the fictional mission lab. The model can place a request on hold. Authorization remains a server policy decision. The console displays the observed feature values and training medians as descriptive context.

## Dataset and evaluation

The generator uses seed 42 to produce 240 synthetic sessions in five families: routine, legitimate burst, rapid access, unusual volume and activity following denials. A latent episode onset determines the risky label. Request spacing, resource variety, volume and denial probabilities overlap between routine and risky sessions. Prior hard denials contribute redacted history. Only eligible examples enter the classification dataset.

The model input comprises request frequency, prior denials, unique targets, prior requested volume, current request size, time since the last attempt, new category, export flag and internal-resource flag. Session ID, family, step number and the label are excluded. Offline generation and serving call the same feature function. Rolls use a 60-second frequency window and a 300-second history window.

| Split | Sessions | Eligible events | Positive events |
| --- | ---: | ---: | ---: |
| Training | 168 | 5,741 | 1,560 |
| Validation | 36 | 1,099 | 379 |
| Test | 36 | 1,216 | 403 |

Models fit only training rows. Candidate average precision on validation selects the model. F1 on validation selects its threshold. The test set is evaluated only for the selected classifier in each training run.

| Candidate | Validation average precision | Validation F1 |
| --- | ---: | ---: |
| Prior baseline | 0.3449 | 0.5129 |
| Logistic regression with standardized features | 0.9375 | 0.8728 |
| Random forest | 0.9606 | 0.9029 |

The selected forest has 100 trees, maximum depth 8 and minimum leaf size 8. Its validation-selected review threshold is 0.53. On held-out synthetic sessions it achieved precision 0.8677, recall 0.8139, F1 0.8399 and average precision 0.9344. At this threshold it flagged 328 risky requests and 50 routine requests. It missed 75 risky requests and passed 763 routine requests.

The dataset reflects the assumptions built into its generator. New domains, sustained loads, users with different access patterns and deployment drift can change error rates. Scores are uncalibrated. The current operating point gives precision and recall equal weight. Future evaluation needs independently authored scenarios and explicit review-cost tradeoffs.

Reproduce with `python -m ml.train`. The generated metadata records the runtime, feature order, training medians and model/data digests. Serving checks compatibility and identifies the loaded artifact by hash in each risk receipt. Detailed results are in [the measured training report](../artifacts/metrics.json).

## Downstream governance experiment

The advanced release uses this existing artifact and threshold unchanged. A separate seven-pattern synthetic experiment measures how routing eligible actions through the fitted classifier changes review workload and permits or holds requests. Its hand-assigned scenario labels and repeated fixed schedules are a different population from the held-out model test. Use its request-level trace for operational examples and retain the original held-out results for classifier evaluation. [Engineering evidence](prompt-b.md)
