"""Lesson 28: synthetic teaching trajectories and Johnson et al. ALBI (2015)."""
import math

from ..atlas.dicom import check


def albi(albumin, bilirubin, albumin_unit='g/L', bilirubin_unit='µmol/L'):
    check(albumin_unit in ('g/L', 'g/dL') and bilirubin_unit in ('µmol/L', 'mg/dL'), 'unsupported units')
    for value in (albumin, bilirubin):
        if value is not None:
            check(type(value) in (int, float) and math.isfinite(value) and value > 0, 'expected a positive value')
    if albumin is None or bilirubin is None:
        return None
    albumin *= 10 if albumin_unit == 'g/dL' else 1
    bilirubin *= 17.1 if bilirubin_unit == 'mg/dL' else 1
    score = 0.66 * math.log10(bilirubin) - 0.085 * albumin
    check(math.isfinite(score), 'invalid score')
    return dict(score=score, grade=1 if score <= -2.60 else 2 if score <= -1.39 else 3)


# Relative days from diagnosis. Each stage describes what is observed at that visit only.
SCENARIOS = {
    'CRLM': [('diagnosis', 0, None, None, None), ('imaging', 7, 42, 41, 13),
             ('systemic', 15, None, None, None), ('review', 72, 29, 33, 28),
             ('resection', 96, None, None, None), ('postop', 101, None, 30, 35),
             ('followup', 186, None, 38, 16)],
    'HCC': [('diagnosis', 0, None, None, None), ('imaging', 5, 55, 36, 22),
            ('tace', 17, None, None, None), ('review', 59, 52, 32, 31),
            ('followup', 116, 51, 34, None)],
}


def timelines():
    cases = {}
    for disease, timeline in SCENARIOS.items():
        events = []
        for stage, day, diameter, albumin, bilirubin in timeline:
            events.append(dict(stage=stage, day=day, diameterMm=diameter, albuminGL=albumin,
                               bilirubinUmolL=bilirubin, albi=albi(albumin, bilirubin)))
        cases[disease] = events
    return dict(version=1, evidence='synthetic', anchor='diagnosis', cases=cases)
