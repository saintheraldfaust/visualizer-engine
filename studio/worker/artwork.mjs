// Older programs used projected globes but plain shapes everywhere else.
export function artworkFor(scene) {
  if (scene.artifactStyle) return scene.artifactStyle;
  if (scene.activity === 'brief') return 'dimensional';
  return scene.program?.portrait.some(m=>m.kind==='earth'||m.kind==='mars') ? 'dimensional' : 'flat';
}
