"""Patient-fold Cox baselines. No fitted patient or individual prediction is exported."""
import csv
from time import perf_counter

import numpy as np
from scipy.optimize import minimize
from scipy.special import logsumexp
from sklearn.model_selection import StratifiedKFold
from threadpoolctl import threadpool_limits

from ..atlas.__main__ import write
from ..atlas.dicom import check, InputError
from ..atlas.infer import digest
from .outcomes import crlm, hcc, radiomics, RAD_SHA
from .sources import SOURCES


def km(time, event, points, *, censoring=False, before=False):
    times, index, counts = np.unique(time, return_inverse=True, return_counts=True)
    events = np.bincount(index, weights=event, minlength=len(times))
    risk = counts[::-1].cumsum()[::-1]
    if censoring:
        # For tied times events occur before censoring (reverse Kaplan-Meier).
        risk, events = risk - events, counts - events
    step = 1 - np.divide(events, risk, out=np.zeros_like(events), where=risk > 0)
    positions = np.searchsorted(times, points, side='left' if before else 'right')
    return np.r_[1., np.cumprod(step)][positions]


def preprocess(train, test, winsorize):
    median = np.nanmedian(train, axis=0)
    check(np.isfinite(median).all(), 'feature missing for entire training fold')
    train, test = [np.where(np.isnan(x), median, x) for x in (train, test)]
    low, high = np.percentile(train, [1, 99], axis=0) if winsorize else (None, None)
    if winsorize:
        train, test = train.clip(low, high), test.clip(low, high)
    mean, scale = train.mean(axis=0), train.std(axis=0)
    scale[scale == 0] = 1
    return (train - mean) / scale, (test - mean) / scale


def cox(train, time, event, test, horizons, ridge):
    """Ridge-penalized Cox partial likelihood and Breslow cumulative hazards, including ties."""
    times, ties = np.unique(time[event], return_counts=True)
    check(len(times) > 0, 'training fold has no events')
    at_risk = time[None, :] >= times[:, None]
    event_sum = train[event].sum(axis=0)

    def objective(beta):
        eta = train @ beta
        scores = np.where(at_risk, eta, -np.inf)
        log_risk = logsumexp(scores, axis=1)
        weights = np.exp(scores - log_risk[:, None])
        loss = ties @ log_risk - event_sum @ beta + .5 * ridge * (beta @ beta)
        gradient = (ties @ weights) @ train - event_sum + ridge * beta
        return loss, gradient

    fit = minimize(objective, np.zeros(train.shape[1]), method='L-BFGS-B', jac=True)
    check(fit.success and np.isfinite(fit.x).all(), 'Cox fit did not converge')
    increments = ties / (at_risk @ np.exp(train @ fit.x))
    baseline = np.r_[0., np.cumsum(increments)][np.searchsorted(times, horizons, side='right')]
    linear = test @ fit.x
    probability = -np.expm1(-np.exp(linear[:, None]) * baseline)
    check(np.isfinite(probability).all(), 'invalid Cox probability')
    return linear, probability


def predict_folds(features, time, event, folds, horizons, config, winsorize=False):
    n = len(time)
    risk = np.zeros(n)
    prob = np.zeros((n, len(horizons)))
    ipcw = np.zeros_like(prob)
    for fold in np.unique(folds):
        valid = folds == fold
        train, test = preprocess(features[~valid], features[valid], winsorize)
        t, e = time[~valid], event[~valid]
        risk[valid], prob[valid] = cox(train, t, e, test, horizons, config['ridge'])
        g = km(t, e, time[valid], censoring=True, before=True)
        gh = km(t, e, horizons, censoring=True)
        for j, point in enumerate(horizons):
            cases = (time[valid] <= point) & event[valid]
            controls = time[valid] > point
            check(gh[j] > 0 and np.all(g[cases] > 0), 'censoring weights unsupported at horizon')
            weights = np.zeros(valid.sum())
            weights[cases] = 1 / g[cases]
            weights[controls] = 1 / gh[j]
            ipcw[valid, j] = weights
    return risk, prob, ipcw


def pair_score(comparable, risk, samples=None):
    """Only compare patients held out of the same fit. Tied risks receive half credit."""
    denom = comparable.sum()
    check(denom > 0, 'no comparable test pairs')
    concordant = comparable * ((risk[:, None] > risk) + .5 * (risk[:, None] == risk))
    value = float(concordant.sum() / denom)
    if samples is None:
        return value
    counts = np.sum((samples @ comparable) * samples, axis=1)
    scores = np.sum((samples @ concordant) * samples, axis=1)
    estimates = scores[counts > 0] / counts[counts > 0]
    return dict(value=value, ci95=np.percentile(estimates, [2.5,97.5]).tolist())


def bootstrap(folds, config):
    rng = np.random.default_rng(config['seed'])
    weights = np.zeros((config['bootstrap'], len(folds)))
    for fold in np.unique(folds):
        ix = np.flatnonzero(folds == fold)
        weights[:, ix] = rng.multinomial(len(ix), np.full(len(ix), 1 / len(ix)), size=len(weights))
    return weights


def estimate(features, time, event, folds, horizons, config):
    samples = bootstrap(folds, config)
    risk, probabilities, ipcw = predict_folds(features, time, event, folds, horizons, config)
    same_fold = folds[:, None] == folds
    comparable = (same_fold & event[:, None] & (time[:, None] < time)).astype(float)
    cindex = pair_score(comparable, risk, samples)
    robust, _, _ = predict_folds(features, time, event, folds, horizons, config, winsorize=True)
    report = dict(concordance=cindex, clippedConcordance=pair_score(comparable, robust), horizons=[])
    for j, at in enumerate(horizons):
        cases = (time <= at) & event
        controls = time > at
        weights = ipcw[:, j]
        prob = probabilities[:, j]
        errors = weights * (cases.astype(float) - prob)**2
        auc = pair_score(same_fold * (weights * cases)[:, None] * (weights * controls), risk, samples)
        calibration = []
        for group in np.array_split(np.argsort(prob, kind='stable'), 3):
            observed = 1 - km(time[group], event[group], at)
            calibration.append(dict(n=len(group), predicted=float(prob[group].mean()), observed=float(observed)))
        report['horizons'].append(dict(at=at, auc=auc, brier=float(errors.mean()),
            brierCI=np.percentile(samples @ errors / len(time), [2.5,97.5]).tolist(), calibration=calibration))
    return report, probabilities


def analyze(rows, name, config):
    time = np.array([r['time'] for r in rows], float)
    check(np.all(np.isfinite(time) & (time > 0)) and all(r['event'] in (0,1) for r in rows), 'invalid outcome')
    event = np.array([r['event'] for r in rows], bool)
    check(len({r['caseAlias'] for r in rows}) == len(rows), 'duplicate patient')
    check(min(event.sum(), (~event).sum()) >= config['folds'], 'insufficient events')
    horizons = config['horizons'][name]
    folds = np.zeros(len(time), int)
    split = StratifiedKFold(config['folds'], shuffle=True, random_state=config['seed'])
    for i, (_, valid) in enumerate(split.split(time, event)):
        folds[valid] = i
    fields = config['models'][name]
    scores, predictions = {}, {}
    for model, names in {**fields, 'combined':fields['clinical'] + fields['imaging']}.items():
        features = np.array([[r[k] for k in names] for r in rows], float)
        scores[model], predictions[model] = estimate(features, time, event, folds, horizons, config)
    points = np.linspace(0, max(horizons), 25)
    curve = [dict(at=float(x), survival=float(y), atRisk=int((time >= x).sum()),
                  events=int(((time <= x) & event).sum()), censored=int(((time <= x) & ~event).sum()))
             for x, y in zip(points, km(time, event, points))]
    return dict(n=len(rows), events=int(event.sum()), censored=int((~event).sum()), models=scores, curve=curve), folds, predictions


def run_survival(folder, native, config):
    params = config['protocol']['survival']
    config.update(nativeManifestSha256=digest(native / 'manifest.json'), radiomicsSha256=RAD_SHA,
                  workbooks={k:v['sha256'] for k, v in SOURCES.items()})
    results, failures = {}, []
    with (folder / 'metrics.csv').open('w', newline='') as f:
        out = csv.writer(f)
        out.writerow(['cohort','model','cIndex','horizon','dynamicAUC','ipcwBrier'])
        for name, source in [('crlm', lambda: crlm(native)), ('hcc-tace', hcc), ('radiomics', radiomics)]:
            start = perf_counter()
            try:
                rows, audit = source()
                with threadpool_limits(limits=1):
                    report, folds, predictions = analyze(rows, name, params)
                report.update(audit=audit)
                np.savez_compressed(folder / (name+'.npz'), folds=folds, aliases=[r['caseAlias'] for r in rows],
                                    time=[r['time'] for r in rows], event=[r['event'] for r in rows], **predictions)
                for model, score in report['models'].items():
                    for item in score['horizons']:
                        out.writerow([name,model,score['concordance']['value'],item['at'],item['auc']['value'],item['brier']])
                results[name] = report
                print(name, len(rows), 'records', round(perf_counter()-start, 2), 's', flush=True)
            except Exception as exc:
                reason = str(exc) if isinstance(exc, InputError) else type(exc).__name__
                failures.append(dict(dataset=name, reason=reason))
                print(name, reason, flush=True)
    write(folder / 'features_schema.json', params['models'])
    write(folder / 'cohort_flow.json', {key:dict(n=r['n'], events=r['events'], censored=r['censored']) for key,r in results.items()})
    return dict(version=1, evidence='retrospective', groups=results), failures
