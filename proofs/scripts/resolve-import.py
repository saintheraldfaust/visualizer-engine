"""Import proof media into a separate local DaVinci Resolve test project."""
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import DaVinciResolveScript

resolve = DaVinciResolveScript.scriptapp('Resolve')
if not resolve:
    raise SystemExit('Resolve scripting bridge unavailable')

proofs = Path(__file__).resolve().parents[1]
media = proofs / 'output' / 'editorial-tests'
project_manager = resolve.GetProjectManager()
current = project_manager.GetCurrentDatabase()
if current and current.get('DbType') == 'Disk':
    name = 'Visualizer Engine - Research Import ' + datetime.now(ZoneInfo('Africa/Lagos')).strftime('%Y-%m-%d %H%M%S')
    project = project_manager.CreateProject(name)
    if not project:
        raise SystemExit('Could not create separate test project')
    scratch = False
else:
    project = project_manager.GetCurrentProject()
    if not project or project.GetName() != 'Untitled Project' or project.GetTimelineCount():
        raise SystemExit('No empty scratch project is available')
    if project.GetMediaPool().GetRootFolder().GetClipList():
        raise SystemExit('Scratch project already contains media')
    name = 'Untitled headless scratch project'
    scratch = True

pool = project.GetMediaPool()
items = []
paths = [
    media / 'shuffle-1080x1920.mp4',
    media / 'shuffle-1920x1080-hq.mov',
    media / 'shuffle-overlay-4444.mov',
    media / 'shuffle-overlay.png',
    proofs / 'output' / 'render-spikes' / 'canvas-4k-l23976.mp4',
]
for path in paths:
    clips = pool.ImportMedia([str(path)]) or []
    items.append({'file': path.name, 'properties': clips[0].GetClipProperty() if clips else None})

sequence = media / 'overlay-sequence' / 'overlay_%04d.png'
clips = pool.ImportMedia([{'FilePath': str(sequence), 'StartIndex': 1, 'EndIndex': 4}]) or []
items.append({'file': 'overlay_%04d.png', 'properties': clips[0].GetClipProperty() if clips else None})
result = {
    'version': resolve.GetVersionString(),
    'project': name,
    'saved': False if scratch else project_manager.SaveProject(),
    'items': [],
}
for item in items:
    props = item['properties'] or {}
    result['items'].append({
        'file': item['file'], 'imported': bool(props),
        'properties': {key: props[key] for key in (
            'Type', 'Resolution', 'FPS', 'Frames', 'Duration', 'Video Codec', 'Alpha mode', 'Data Level',
        ) if key in props},
    })
print(json.dumps(result, indent=2))
if not all(item['imported'] for item in result['items']):
    raise SystemExit('At least one import was unsuccessful')
