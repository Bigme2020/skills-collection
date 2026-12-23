import json
import sys
import tempfile
import unittest
from pathlib import Path

from session_profile import profile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from PIL import Image
from review_sheets import sheets


class EvidenceTests(unittest.TestCase):
    def test_parallel_intervals_and_review_split(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'test.jsonl'
            events = [({}, 0), ({'role': 'assistant', 'content': [
                {'type': 'toolCall', 'id': '1', 'name': 'subagent', 'arguments': {'agent': 'reviewer'}},
                {'type': 'toolCall', 'id': '2', 'name': 'read', 'arguments': {'path': 'foo.png'}}]}, 2),
                ({'role': 'toolResult', 'toolCallId': '2', 'content': [{'type': 'image'}]}, 4),
                ({'role': 'toolResult', 'toolCallId': '1', 'content': []}, 5),
                ({'role': 'assistant', 'content': []}, 9)]
            path.write_text(''.join(json.dumps({'type': 'message', 'message': m,
                'timestamp': f'2026-01-01T00:00:0{s}Z'}) + '\n' for m, s in events))
            result = profile(path)
            self.assertEqual(result['firstReview'], {'turn': 1, 'seconds': 2})
            self.assertEqual(result['toolIntervals'], 3)
            self.assertEqual(result['assistantGaps'], 6)
            self.assertEqual(result['afterFirstReview'], {'response': 1})

    def test_render_only_regions_ignore_design_mapping(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            Image.new('RGB', (4, 6)).save(root / 'page.png')
            plan = root / 'plan.json'
            target = {'id': 'page', 'renders': ['page.png'], 'regions': [[1, 2, 4, 6]]}
            plan.write_text(json.dumps({'designWidth': 2, 'targets': [target]}))
            result = sheets(plan, root / 'out')
            self.assertEqual(len(result['targets'][0]['columns']), 1)
            with Image.open(root / 'out/page.1.png') as image:
                self.assertEqual(image.size, (3, 4))
            target['renders'] = []
            plan.write_text(json.dumps({'targets': [target]}))
            with self.assertRaisesRegex(ValueError, 'missing render'):
                sheets(plan, root / 'empty')

    def test_all_columns_survive_crop(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for color in ('red', 'green', 'blue'):
                Image.new('RGB', (4, 6) if color == 'red' else (2, 2), color).save(root / (color + '.png'))
            plan = root / 'plan.json'
            config = {'designWidth': 2, 'designBox': [0, 1, 2, 3], 'regions': [[0, 0, 1, 2]],
                      'targets': [{'id': 'a', 'design': 'red.png', 'renders': ['green.png', 'blue.png']}]}
            plan.write_text(json.dumps(config))
            result = sheets(plan, root / 'ok')
            self.assertEqual(result['visualVerdict'], 'pending')
            with Image.open(root / 'ok/a.1.png') as im:
                self.assertEqual(im.size, (3, 2))
                self.assertEqual(im.getpixel((2, 0)), (0, 0, 255, 255))
            config['regions'] = [[0, 0, 3, 2]]
            plan.write_text(json.dumps(config))
            with self.assertRaises(ValueError):
                sheets(plan, root / 'bad')
            self.assertFalse((root / 'bad/index.json').exists())


if __name__ == '__main__':
    unittest.main()
