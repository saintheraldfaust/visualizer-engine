use crate::store::{self, error, read_json, write_json, Scene, Snapshot, StudioResult};
use crate::Studio;
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
};
use tauri::State;

fn folder(root: &Path, project: &str) -> StudioResult<PathBuf> {
    if !store::identifier(project) {
        return Err("Invalid project ID.".into());
    }
    let link = root.join(project).join("workspace.json");
    if link.try_exists().map_err(error)? {
        let dir: PathBuf = read_json(&link)?;
        if !dir.is_absolute() || !dir.is_dir() {
            return Err(format!(
                "Source folder unavailable. Restore {}",
                dir.display()
            ));
        }
        return Ok(dir);
    }
    Ok(root.join(project).join("source"))
}

pub fn create(
    root: &Path,
    id: &str,
    scene: Scene,
    workspace: Option<PathBuf>,
) -> StudioResult<Snapshot> {
    scene.validate()?;
    let project = root.join(id);
    if let Some(parent) = workspace {
        let dir = parent.canonicalize().map_err(error)?.join(id);
        // Reserve a new directory. Never place instructions or files into an
        // existing editor workspace, even if the same project name is reused.
        fs::create_dir(&dir).map_err(|e| format!("Cannot create {}. {e}", dir.display()))?;
        fs::create_dir(&project).map_err(error)?;
        write_json(&project.join("workspace.json"), &dir)?;
    }
    let saved = store::save(root, id, scene, None)?;
    prepare(root, id)?;
    Ok(saved)
}

fn prepare(root: &Path, project: &str) -> StudioResult<PathBuf> {
    let current = store::open(root, project)?;
    let dir = folder(root, project)?;
    fs::create_dir_all(&dir).map_err(error)?;
    let path = dir.join("scene.json");
    if !path.exists() {
        write_json(&path, &current.scene)?;
    }
    for (name, body) in [
        ("AGENTS.md", include_str!("../../PROJECT.md")),
        ("CREATIVE-BRIEF.md", include_str!("../../CREATIVE-BRIEF.md")),
        (
            "SCENE-AUTHORING.md",
            include_str!("../../SCENE-AUTHORING.md"),
        ),
        ("simulation.md", include_str!("../../worker/simulation.md")),
        ("contract.ts", include_str!("../../worker/contract.ts")),
        ("proof.mjs", include_str!("../../scripts/proof.mjs")),
    ] {
        let file = dir.join(name);
        if !file.exists() {
            fs::write(file, body).map_err(error)?;
        }
    }
    Ok(dir)
}

#[tauri::command]
pub fn project_source(state: State<Studio>, project: String) -> StudioResult<PathBuf> {
    let _lock = state.write_lock.lock().map_err(error)?;
    prepare(&state.projects, &project)
}

#[tauri::command]
pub fn open_source(state: State<Studio>, project: String, editor: String) -> StudioResult<()> {
    let dir = folder(&state.projects, &project)?;
    let mut command = Command::new("/usr/bin/open");
    if editor != "Finder" {
        if !matches!(
            editor.as_str(),
            "Visual Studio Code" | "Cursor" | "Zed" | "Windsurf" | "OpenCode" | "Codex"
        ) {
            return Err("Choose an available editor.".into());
        }
        command.arg("-a").arg(&editor);
    }
    if command.arg(dir).status().map_err(error)?.success() {
        Ok(())
    } else {
        Err(format!(
            "Could not open {editor}. Choose another editor or Finder."
        ))
    }
}

fn read_source(root: &Path, project: &str) -> StudioResult<Scene> {
    let scene: Scene = read_json(&folder(root, project)?.join("scene.json"))?;
    scene.validate()?;
    Ok(scene)
}

fn same(a: &Scene, b: &Scene) -> StudioResult<bool> {
    Ok(serde_json::to_value(a).map_err(error)? == serde_json::to_value(b).map_err(error)?)
}

// Only Studio writes revision files. Never normalize or rewrite an editor save
// when importing it into history.
fn sync(root: &Path, project: &str, expected: &str) -> StudioResult<Option<Snapshot>> {
    let scene = read_source(root, project)?;
    let current = store::open(root, project)?;
    if !same(&scene, &current.scene)? {
        return store::save(root, project, scene, Some(&current.revision)).map(Some);
    }
    Ok((current.revision != expected).then_some(current))
}

#[tauri::command]
pub fn sync_source(
    state: State<Studio>,
    project: String,
    expected: String,
) -> StudioResult<Option<Snapshot>> {
    let _lock = state.write_lock.lock().map_err(error)?;
    sync(&state.projects, &project, &expected)
}

pub fn save(root: &Path, project: &str, scene: Scene, expected: &str) -> StudioResult<Snapshot> {
    let current = store::open(root, project)?;
    let path = folder(root, project)?.join("scene.json");
    if current.revision != expected || !same(&read_source(root, project)?, &current.scene)? {
        return Err(
            "The source changed. Save a portable copy of your draft or reload the source.".into(),
        );
    }
    scene.validate()?;
    write_json(&path, &scene)?;
    // If history cannot be written, the next sync can recover from scene.json.
    store::save(root, project, scene, Some(expected))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn workspace_uses_a_new_subfolder_and_preserves_existing_files() {
        let root = std::env::temp_dir().join(store::unique_id("workspace"));
        let parent = root.join("repo");
        let projects = root.join("projects");
        fs::create_dir_all(parent.join("existing")).unwrap();
        fs::create_dir_all(&projects).unwrap();
        let scene = Scene::new_brief("demo");
        assert!(create(&projects, "existing", scene.clone(), Some(parent.clone())).is_err());
        assert!(!parent.join("existing/scene.json").exists());
        create(&projects, "demo", scene, Some(parent.clone())).unwrap();
        assert!(parent.join("demo/scene.json").is_file());
        assert!(parent.join("demo/AGENTS.md").is_file());
        assert!(!parent.join("AGENTS.md").exists());
        assert!(!parent.join("demo/current.json").exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn editor_round_trip_and_conflicts() {
        let root = std::env::temp_dir().join(store::unique_id("source"));
        let mut scene = Scene::new_brief("demo");
        let first = store::save(&root, "demo", scene.clone(), None).unwrap();
        let dir = prepare(&root, "demo").unwrap();
        let file = dir.join("scene.json");
        assert!(dir.join("AGENTS.md").is_file());
        assert!(sync(&root, "demo", &first.revision).unwrap().is_none());
        fs::write(&file, "{").unwrap();
        assert!(sync(&root, "demo", &first.revision).is_err());
        assert!(save(&root, "demo", scene.clone(), &first.revision).is_err());
        scene.duration_seconds = 12.;
        write_json(&file, &scene).unwrap();
        prepare(&root, "demo").unwrap();
        assert!(save(&root, "demo", scene.clone(), &first.revision).is_err());
        let next = sync(&root, "demo", &first.revision).unwrap().unwrap();
        assert_eq!(next.scene.duration_seconds, 12.);
        scene.duration_seconds = 9.;
        save(&root, "demo", scene, &next.revision).unwrap();
        assert_eq!(read_source(&root, "demo").unwrap().duration_seconds, 9.);
        assert_eq!(store::revisions(&root, "demo").unwrap().len(), 3);
        fs::remove_dir_all(root).unwrap();
    }
}
