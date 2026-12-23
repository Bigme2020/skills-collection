"""Build whole and regional sheets from aligned local evidence. Requires Pillow."""
import argparse
import hashlib
import io
import json
import re
from pathlib import Path

from PIL import Image


def crop(image, box):
    x, y, right, bottom = box
    if not (0 <= x < right <= image.width and 0 <= y < bottom <= image.height):
        raise ValueError(f'Crop {box} outside {image.size}')
    return image.crop(box)


def sheets(plan, output):
    config = json.loads(plan.read_text(encoding='utf8'))
    output.mkdir(parents=True, exist_ok=False)
    index = {'visualVerdict': 'pending', 'targets': []}
    names = set()
    for target in config['targets']:
        name = target['id']
        if not re.fullmatch(r'[\w-]+', name) or name in names:
            raise ValueError(f'Invalid or duplicate id: {name}')
        names.add(name)
        images, sources = [], []
        if not target['renders']:
            raise ValueError(f'{name}: missing render')
        paths = list(target['renders'])
        if 'design' in target:
            paths.insert(0, target['design'])
        for path in paths:
            data = (plan.parent / path).read_bytes()
            sources.append({'path': path, 'sha256': hashlib.sha256(data).hexdigest()})
            images.append(Image.open(io.BytesIO(data)).convert('RGBA'))
        width, height = images[-1].size
        if 'design' in target:
            design = images[0]
            if 'designWidth' in config or 'designWidth' in target:
                w = target.get('designWidth', config.get('designWidth'))
                design = design.resize((w, round(design.height * w / design.width)), Image.Resampling.LANCZOS)
            box = target.get('designBox', config.get('designBox'))
            images[0] = crop(design, box) if box is not None else design
        if any(im.size != (width, height) for im in images):
            raise ValueError(f'{name}: verify scale and crop, got {[im.size for im in images]}')
        files = []
        for i, region in enumerate([None, *target.get('regions', config.get('regions', []))]):
            panels = [crop(im, region) for im in images] if i else images
            w, h = panels[0].size
            sheet = Image.new('RGBA', (w * len(panels), h))
            for column, panel in enumerate(panels):
                sheet.paste(panel, (column * w, 0))
            filename = f'{name}.{i}.png'
            sheet.save(output / filename)
            files.append({'file': filename, 'region': region})
        index['targets'].append({'id': name, 'columns': sources, 'files': files})
    if not names:
        raise ValueError('No targets')
    (output / 'index.json').write_text(json.dumps(index, indent=2) + '\n', encoding='utf8')
    return index


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    index = sheets(args.plan, args.output)
    print(json.dumps({'targets': len(index['targets']), 'index': str(args.output / 'index.json'), 'visualVerdict': 'pending'}))
