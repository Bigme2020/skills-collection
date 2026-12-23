"""Offline Pi session timing. Usage: python3 session_profile.py SESSION.jsonl [...]

One row per persisted assistant message. Tags are command-based estimates, may
coexist, and are never summed for timing. Gaps include scheduling and inference.
Child timelines overlap the parent. Token counts are as reported by the provider.
"""
import argparse
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import median


def classify(call):
    name, args = call['name'], call.get('arguments', {})
    cmd = args.get('command', '')
    if name == 'subagent':
        action = args.get('action', 'resume' if args.get('resume') else 'start')
        return 'review' if args.get('agent') == 'reviewer' else 'agent-' + action
    for source in ('lanhu', 'figma'):
        if source in name or source in str(args.get('tool', '')):
            return source
    if name == 'read' and re.search(r'\.(png|jpe?g|webp)$', args.get('path', ''), re.I):
        return 'image'
    if re.search(r'playwright-cli|ui-evidence\.mjs|run-code|capture-ui\.mjs', cmd):
        return 'browser'
    if re.search(r'\b(jest|eslint|tsc|prettier|react-doctor|build|test:staged)\b', cmd):
        return 'checks'
    if re.search(r'\bgit (add|commit|diff|status|log|show|rev-parse)\b', cmd):
        return 'git'
    if re.search(r'visual-loop-state|manifest\.json|compare\.py|sha256|\bPIL\b', cmd):
        return 'evidence'
    return name


def events(path):
    with path.open(encoding='utf8') as stream:
        yield from map(json.loads, stream)


def profile(path, timeline=False):
    start = previous = None
    turns, tags, results, seen = [], set(), {}, set()
    tokens, counts, before, after = Counter(), Counter(), Counter(), Counter()
    review = None
    waits = gaps = other = 0
    for event in events(path):
        now = datetime.fromisoformat(event['timestamp'].replace('Z', '+00:00')).timestamp()
        if start is None:
            start = previous = now
        elapsed = now - previous
        previous = now
        message = event.get('message', {})
        role = message.get('role')
        if role == 'assistant':
            gaps += elapsed
            usage = message.get('usage', {})
            for key in ('input', 'cacheRead', 'cacheWrite', 'output'):
                tokens[key] += usage.get(key, 0)
            context = sum(usage.get(k, 0) for k in ('input', 'cacheRead', 'cacheWrite'))
            counts['peakPrompt'] = max(counts['peakPrompt'], context)
            calls = [c for c in message.get('content', []) if c['type'] == 'toolCall']
            tags = {classify(c) for c in calls} or {'response'}
            for c in calls:
                tag = classify(c)
                results[c['id']] = tag
                if tag in ('image', 'read', 'browser', 'checks', 'lanhu', 'figma'):
                    key = json.dumps([c['name'], c['arguments']], sort_keys=True)
                    if key in seen:
                        counts['repeat-' + tag] += 1
                    seen.add(key)
            turns.append({'turn': len(turns)+1, 'at': round(now-start, 2), 'gap': round(elapsed, 2),
                          'tags': sorted(tags), 'tools': 0, 'errors': 0})
            (before if review is None else after).update(tags)
            if review is None and 'review' in tags:
                review = {'turn': len(turns), 'seconds': round(now-start, 2)}
        elif role == 'toolResult' and turns:
            # Disjoint event intervals count concurrent tool waits only once.
            waits += elapsed
            turns[-1]['tools'] += elapsed
            if message.get('isError'):
                counts['error-' + results.get(message.get('toolCallId'), 'unknown')] += 1
                turns[-1]['errors'] += 1
            counts['imagesReturned'] += sum(c['type'] == 'image' for c in message['content'])
        else:
            other += elapsed
            if event['type'] == 'compaction':
                counts['compactions'] += 1
    if start is None:
        raise ValueError(f'Empty session: {path}')
    for row in turns:
        row['tools'] = round(row['tools'], 2)
    report = dict(run=path.parents[1].name if path.name == 'session.jsonl' else path.stem,
                  seconds=round(now-start, 2), turns=len(turns), firstReview=review,
                  assistantGaps=round(gaps, 2), medianGap=median(t['gap'] for t in turns) if turns else None,
                  toolIntervals=round(waits, 2), otherIntervals=round(other, 2),
                  tokens=tokens, counts=counts, throughFirstReview=before, afterFirstReview=after)
    if timeline:
        report['timeline'] = turns
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sessions', type=Path, nargs='+')
    parser.add_argument('--timeline', action='store_true')
    args = parser.parse_args()
    reports = []
    for path in args.sessions:
        report = profile(path, args.timeline)
        report['children'] = [profile(p) for p in sorted(path.with_suffix('').glob('*/run-*/session.jsonl'))]
        reports.append(report)
    print(json.dumps(reports, indent=2))
