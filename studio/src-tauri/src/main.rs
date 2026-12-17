#[cfg(test)]
mod agent;
mod assets;
mod layers;
mod program;
mod references;
#[cfg(test)]
mod sequence;
mod source;
mod store;
mod worker;

use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{Arc, Mutex},
};
use store::{error, identifier, read_json, write_json, Scene, Snapshot, StudioResult};
use tauri::{path::BaseDirectory, Manager, State};

struct Studio {
    projects: PathBuf,
    assets: PathBuf,
    runtime: PathBuf,
    jobs: PathBuf,
    write_lock: Mutex<()>,
    preview: Arc<Mutex<Option<worker::Preview>>>,
}

#[tauri::command]
fn projects(state: State<Studio>) -> StudioResult<Vec<String>> {
    store::list(&state.projects)
}

#[tauri::command]
fn new_project(
    state: State<Studio>,
    name: String,
    environment: String,
    assets: Vec<assets::Asset>,
    workspace: Option<PathBuf>,
) -> StudioResult<Snapshot> {
    let _guard = state.write_lock.lock().map_err(error)?;
    let title = name.trim();
    if title.is_empty() || title.chars().count() > 60 {
        return Err("Enter a project name up to 60 characters.".into());
    }
    let id = available_project(&state.projects, title);
    let scene = starter_scene(&id, title, environment, assets)?;
    source::create(&state.projects, &id, scene, workspace)
}

fn starter_scene(
    id: &str,
    title: &str,
    environment: String,
    assets: Vec<assets::Asset>,
) -> StudioResult<Scene> {
    let mut scene = Scene::new_brief(id);
    scene.brief.title = title.to_string();
    scene.environment = environment;
    scene.assets = assets;
    scene.artifact_style = Some(store::ArtifactStyle::Dimensional);
    scene.activity = "custom".into();
    let mark = json!({"id":"title","kind":"metric","x":0.07,"y":0.3,"width":0.86,"height":0.4,
        "size":0.16,"text":title,"role":"accent","motion":"snap","enter":0,"settle":0.05});
    scene.program = Some(
        serde_json::from_value(json!({"title":title,"portrait":[mark],"landscape":[mark]}))
            .map_err(error)?,
    );
    Ok(scene)
}

const EXAMPLES: &[(&str, &str, &str)] = &[
    (
        "creative-thief",
        "Creative thief · Pocket player",
        include_str!("../resources/creative-thief.scene.json"),
    ),
    (
        "clock-study",
        "Problem finding · Clock sketches",
        include_str!("../resources/clock-study.scene.json"),
    ),
    (
        "solar-system",
        "The moving solar system",
        include_str!("../../examples/solar-system.scene.json"),
    ),
    (
        "gdp",
        "What is GDP?",
        include_str!("../../examples/gdp.scene.json"),
    ),
    (
        "earth-mars",
        "Earth vs Mars",
        include_str!("../../examples/earth-mars.scene.json"),
    ),
    (
        "shuffle",
        "Shuffle experiment",
        include_str!("../../examples/shuffle.scene.json"),
    ),
    (
        "bank",
        "Interbank transfer",
        include_str!("../../examples/bank.scene.json"),
    ),
    (
        "voice",
        "Recorded voice",
        include_str!("../../examples/voice.scene.json"),
    ),
    (
        "anc",
        "Noise cancellation",
        include_str!("../../examples/anc.scene.json"),
    ),
    (
        "text",
        "Editorial typography",
        include_str!("../../examples/text.scene.json"),
    ),
    (
        "character",
        "Stickman reaction",
        include_str!("../../examples/character.scene.json"),
    ),
    (
        "network",
        "Relationship map",
        include_str!("../../examples/network.scene.json"),
    ),
    (
        "graphic-sequence",
        "Graphic sequence",
        include_str!("../../examples/graphic-sequence.scene.json"),
    ),
];

#[tauri::command]
fn launch_example() -> Option<String> {
    let mut args = std::env::args().skip(1);
    args.find(|arg| arg == "--example")?;
    args.next()
        .filter(|id| EXAMPLES.iter().any(|(key, _, _)| key == id))
}

#[tauri::command]
fn examples() -> Vec<Value> {
    EXAMPLES
        .iter()
        .map(|(id, title, _)| json!({"id":id,"title":title}))
        .collect()
}

#[tauri::command]
fn open_example(state: State<Studio>, id: String) -> StudioResult<Snapshot> {
    let (_, _, source) = EXAMPLES
        .iter()
        .find(|(key, _, _)| *key == id)
        .ok_or("That example is unavailable.")?;
    let scene: Scene = serde_json::from_str(source).map_err(error)?;
    scene.require_composition()?;
    let _guard = state.write_lock.lock().map_err(error)?;
    let base = format!("example-{id}");
    let mut name = base.clone();
    let mut number = 2;
    while state.projects.join(&name).exists() {
        name = format!("{base}-{number}");
        number += 1;
    }
    store::save(&state.projects, &name, scene, None)
}

#[tauri::command]
fn open_project(state: State<Studio>, project: String) -> StudioResult<Snapshot> {
    store::open(&state.projects, &project)
}

#[tauri::command]
fn save_revision(
    state: State<Studio>,
    project: String,
    expected: String,
    scene: Scene,
) -> StudioResult<Snapshot> {
    let _guard = state.write_lock.lock().map_err(error)?;
    source::save(&state.projects, &project, scene, &expected)
}

#[tauri::command]
fn project_revisions(state: State<Studio>, project: String) -> StudioResult<Vec<String>> {
    store::revisions(&state.projects, &project)
}

#[tauri::command]
fn read_revision(
    state: State<Studio>,
    project: String,
    revision: String,
) -> StudioResult<Snapshot> {
    store::revision(&state.projects, &project, &revision)
}

#[tauri::command]
fn save_package(path: PathBuf, scene: Scene) -> StudioResult<()> {
    scene.require_composition()?;
    if path.extension().and_then(|x| x.to_str()) != Some("json") {
        return Err("Choose a .json filename for the portable scene.".into());
    }
    write_json(&path, &scene)
}

#[tauri::command]
fn import_package(path: PathBuf, scene: Option<Scene>) -> StudioResult<Scene> {
    let candidate: Scene = read_json(&path)?;
    candidate.require_composition()?;
    let candidate = match scene {
        Some(source) => candidate.attach_to_brief(&source),
        None => candidate,
    };
    candidate.require_composition()?;
    Ok(candidate)
}

#[tauri::command]
fn import_brief(path: PathBuf, scene: Scene) -> StudioResult<Scene> {
    let brief: Value = read_json(&path)?;
    if brief["schemaVersion"] != 1 {
        return Err("The brief must declare Content Engine schema version 1.".into());
    }
    let mut draft = serde_json::to_value(Scene::new_brief("imported-brief")).map_err(error)?;
    let current = serde_json::to_value(scene).map_err(error)?;
    for key in [
        "environment",
        "durationSeconds",
        "aspect",
        "fps",
        "artifactStyle",
    ] {
        if key != "environment" || matches!(current[key].as_str(), Some("arcade" | "workshop")) {
            draft[key] = current[key].clone();
        }
    }
    draft["brief"] = json!({
        "projectId":brief["projectId"],"scriptSegmentId":brief["scriptSegmentId"],"narration":brief["narration"],
    });
    if brief["durationSeconds"].is_number() {
        draft["durationSeconds"] = brief["durationSeconds"].clone();
    }
    if brief["output"]["aspect"].is_string() {
        draft["aspect"] = brief["output"]["aspect"].clone();
    }
    if brief["output"]["fps"].is_object() {
        draft["fps"] = brief["output"]["fps"].clone();
    }
    let result: Scene = serde_json::from_value(draft).map_err(error)?;
    result.validate()?;
    Ok(result)
}

#[tauri::command]
async fn render_preview(
    state: State<'_, Studio>,
    scene: Scene,
    frame: u32,
    inspect: Option<bool>,
) -> StudioResult<Value> {
    scene.require_composition()?;
    let preview = state.preview.clone();
    let runtime = state.runtime.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut running = preview.lock().map_err(error)?;
        if running.is_none() {
            *running = Some(worker::Preview::start(&runtime)?);
        }
        let data = json!({"scene":scene,"frame":frame.min(scene.frames().saturating_sub(1)),"inspect":inspect.unwrap_or(false)});
        let reply = running
            .as_mut()
            .ok_or("The preview worker could not start.")?
            .request(&data);
        if reply.is_err() {
            running.take();
        }
        reply
    })
    .await
    .map_err(error)?
}

fn job_path(state: &Studio, job: &str) -> StudioResult<PathBuf> {
    if !identifier(job) || !job.starts_with("job-") {
        return Err("Invalid render job ID.".into());
    }
    Ok(state.jobs.join(job))
}

#[tauri::command]
fn export_progress(state: State<Studio>, job: String) -> StudioResult<Option<Value>> {
    let path = job_path(&state, &job)?.join("progress.json");
    if !path.exists() {
        return Ok(None);
    }
    read_json(&path).map(Some)
}

#[tauri::command]
fn cancel_export(state: State<Studio>, job: String) -> StudioResult<()> {
    let path = job_path(&state, &job)?;
    if !path.is_dir() {
        return Err("The render job has already stopped.".into());
    }
    fs::write(path.join("cancel"), b"").map_err(error)
}

#[tauri::command]
async fn export_revision(
    state: State<'_, Studio>,
    project: String,
    revision: String,
    directory: PathBuf,
    codec: String,
    resolution: u32,
    start_frame: Option<u32>,
    end_frame: Option<u32>,
    job: String,
) -> StudioResult<Value> {
    let snapshot = store::revision(&state.projects, &project, &revision)?;
    snapshot.scene.require_composition()?;
    let runtime = state.runtime.clone();
    let total = snapshot.scene.frames();
    let first = start_frame.unwrap_or(0);
    let end = end_frame.unwrap_or(total);
    if first >= end || end > total {
        return Err("Select a non-empty frame range within the saved revision.".into());
    }
    let records = state.projects.join(project).join("exports");
    let control = job_path(&state, &job)?;
    if !matches!(codec.as_str(), "h264" | "prores-hq" | "prores-alpha")
        || !matches!(resolution, 1080 | 2160)
    {
        return Err("Choose a supported export preset.".into());
    }
    if codec == "prores-alpha" && snapshot.scene.activity != "shuffle" {
        return Err("The transparent preset is available for the shuffle study.".into());
    }
    let directory = directory.canonicalize().map_err(error)?;
    if !directory.is_dir() {
        return Err("Select a writable export folder.".into());
    }
    fs::create_dir(&control).map_err(error)?;
    tauri::async_runtime::spawn_blocking(move ||{
        let result=(||{
            let ffmpeg=worker::executable("ffmpeg","VISUALIZER_FFMPEG")?;
            let ffprobe=worker::executable("ffprobe","VISUALIZER_FFPROBE")?;
            let export=store::unique_id("export");
            let ext=if codec=="h264"{"mp4"}else{"mov"};
            let span=if first==0 && end==total {String::new()}else{format!("-f{first}-{}",end-1)};
            let output=directory.join(format!("{}{span}-{export}.{ext}",snapshot.project));
            let input=json!({"scene":snapshot.scene,"startFrame":first,"endFrame":end,"output":output,"codec":codec,"resolution":resolution,"ffmpeg":ffmpeg,"ffprobe":ffprobe,"control":control});
            let mut verified=worker::export(&runtime,&input)?;
            verified["exportRevision"]=json!(export);
            verified["sceneRevision"]=json!(snapshot.revision);
            verified["sceneSeed"]=json!(snapshot.scene.seed);
            verified["creativeSnapshot"]=json!("r0.3");
            verified["studioVersion"]=json!(env!("CARGO_PKG_VERSION"));
            verified["project"]=json!({
                "projectId":snapshot.scene.brief.project_id,
                "scriptSegmentId":snapshot.scene.brief.script_segment_id,
            });
            fs::create_dir_all(&records).map_err(error)?;
            write_json(&records.join(format!("{export}.json")),&verified)?;
            write_json(&output.with_extension("json"),&verified)?;
            Ok(verified)
        })();
        let _=fs::remove_dir_all(&control);
        result
    }).await.map_err(error)?
}

#[cfg(test)]
fn script_title(script: &str) -> String {
    fn heading(line: &str) -> &str {
        line.trim()
            .trim_start_matches('#')
            .trim()
            .trim_matches('*')
            .trim()
    }
    let title = script
        .lines()
        .take(12)
        .filter(|line| line.trim_start().starts_with("# "))
        .map(heading)
        .find(|line| {
            !line.is_empty() && !line.to_ascii_lowercase().starts_with("visual commission")
        })
        .or_else(|| {
            script
                .lines()
                .take(12)
                .filter(|line| line.trim_start().starts_with("## "))
                .map(heading)
                .find(|line| !line.is_empty())
        })
        .or_else(|| script.lines().map(heading).find(|line| !line.is_empty()))
        .unwrap_or("Untitled shot");
    title.chars().take(75).collect()
}

fn available_project(root: &std::path::Path, title: &str) -> String {
    let stem = title
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join("-")
        .to_ascii_lowercase();
    let stem = if stem.is_empty() {
        "shot"
    } else {
        &stem[..stem.len().min(60)]
    };
    std::iter::once(stem.to_owned())
        .chain((2..).map(|suffix| format!("{stem}-{suffix}")))
        .find(|project| !root.join(project).exists())
        .unwrap()
}

#[tauri::command]
fn import_project_file(
    state: State<Studio>,
    path: PathBuf,
    kind: String,
) -> StudioResult<Snapshot> {
    let title = path
        .file_stem()
        .and_then(|name| name.to_str())
        .unwrap_or("Imported shot");
    let _guard = state.write_lock.lock().map_err(error)?;
    let project = available_project(&state.projects, title);
    let scene = match kind.as_str() {
        "import_brief" => import_brief(path, Scene::new_brief(&project))?,
        "import_package" => import_package(path, None)?,
        _ => return Err("Choose a Content Engine brief or a scene package.".into()),
    };
    store::save(&state.projects, &project, scene, None)
}

#[cfg(test)]
fn prepare_script(
    root: &std::path::Path,
    script: String,
    direction: String,
    references: Option<Vec<references::Reference>>,
    source: Option<(String, String)>,
    environment: Option<String>,
    artifact_style: Option<store::ArtifactStyle>,
    assets: Option<Vec<assets::Asset>>,
) -> StudioResult<Snapshot> {
    if script.trim().is_empty() {
        return Err("Enter the script this shot should illustrate.".into());
    }
    let title = script_title(&script);
    if let Some((project, revision)) = source {
        let current = store::open(root, &project)?;
        if current.revision != revision || !current.scene.is_brief() {
            return Err("This draft changed. Reopen it before generating.".into());
        }
        let mut scene = current.scene;
        if let Some(items) = assets {
            scene.assets = items;
        }
        scene.artifact_style = artifact_style.or(scene.artifact_style);
        scene.set_script(title, script, direction);
        if let Some(choice) = environment {
            scene.environment = choice;
        }
        if let Some(references) = references {
            scene.brief.references = references;
        }
        return store::save(root, &project, scene, Some(&revision));
    }
    let project = available_project(root, &title);
    let mut scene = Scene::new_brief(&project);
    scene.assets = assets.unwrap_or_default();
    scene.artifact_style = artifact_style;
    scene.set_script(title, script, direction);
    if let Some(choice) = environment {
        scene.environment = choice;
    }
    scene.brief.references = references.unwrap_or_default();
    store::save(root, &project, scene, None)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            let projects = data.join("projects");
            let assets = data.join("asset-library");
            fs::create_dir_all(&assets)?;
            let jobs = data.join("export-jobs");
            fs::create_dir_all(&projects)?;
            fs::create_dir_all(&jobs)?;
            let runtime = app.path().resolve("runtime", BaseDirectory::Resource)?;
            // Keep machine-specific paths out of shareable project folders.
            write_json(&data.join("runtime.json"), &runtime).map_err(std::io::Error::other)?;
            app.manage(Studio {
                assets,
                projects,
                runtime,
                jobs,
                write_lock: Mutex::new(()),
                preview: Arc::new(Mutex::new(None)),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            assets::asset_library,
            assets::resolve_asset,
            projects,
            new_project,
            examples,
            launch_example,
            open_example,
            open_project,
            save_revision,
            project_revisions,
            read_revision,
            import_package,
            save_package,
            import_brief,
            import_project_file,
            render_preview,
            export_revision,
            export_progress,
            cancel_export,
            source::project_source,
            source::open_source,
            source::sync_source
        ])
        .run(tauri::generate_context!())
        .expect("Could not launch Visualizer Engine");
}

#[cfg(test)]
mod workflow_tests {
    use super::*;

    #[test]
    fn creative_thief_opens_as_one_long_composition() {
        let scene: Scene = serde_json::from_str(include_str!("../resources/creative-thief.scene.json")).unwrap();
        scene.require_composition().unwrap();
        assert_eq!(scene.frames(), 2016);
    }

    #[test]
    fn clock_example_opens_and_rejects_a_second_script() {
        let (_, _, source) = EXAMPLES
            .iter()
            .find(|(id, _, _)| *id == "clock-study")
            .unwrap();
        let scene: Scene = serde_json::from_str(source).unwrap();
        scene.require_composition().unwrap();
        assert_eq!(scene.frames(), 720);
        let mut invalid = serde_json::to_value(scene).unwrap();
        invalid["program"]["landscape"][0]["text"] = json!("return;");
        assert!(serde_json::from_value::<Scene>(invalid)
            .unwrap()
            .validate()
            .is_err());
    }

    #[test]
    fn starter_is_an_editable_composition_in_both_layouts() {
        for environment in ["arcade", "workshop"] {
            let scene =
                starter_scene("demo", "Monthly growth", environment.into(), vec![]).unwrap();
            scene.require_composition().unwrap();
            let data = serde_json::to_value(scene).unwrap();
            for layout in ["portrait", "landscape"] {
                assert_eq!(data["program"][layout][0]["text"], "Monthly growth");
            }
        }
    }

    #[test]
    fn importing_a_brief_clears_the_previous_composition_in_the_draft() {
        let previous: Scene =
            serde_json::from_str(include_str!("../../examples/bank.scene.json")).unwrap();
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../examples/content-engine-shuffle.json");
        let imported = import_brief(path, previous).unwrap();
        let json = serde_json::to_value(&imported).unwrap();
        assert!(imported.is_brief());
        assert_eq!(json["brief"]["projectId"], "idiot-shuffle-01");
        assert_eq!(json["brief"]["scriptSegmentId"], "beat-04");
        assert_eq!(json["aspect"], "9:16");
        assert!(json["heading"]["portrait"].as_array().unwrap().is_empty());
        assert!(imported.require_composition().is_err());
    }

    #[test]
    fn long_commission_creates_a_recoverable_shot_without_source_ids() {
        let root = std::env::temp_dir().join(store::unique_id("visualizer-script"));
        let script = if let Some(path) = std::env::var_os("VISUALIZER_SCRIPT_FIXTURE") {
            fs::read_to_string(path).unwrap()
        } else {
            format!(
                "# VISUAL COMMISSION 001\n## The shuffle test\n\n**Aspect ratio:** 9:16\n**Resolution:** 2160 × 3840\n**Frame rate:** 60 FPS\n**Target duration:** 18–22 seconds\n**Environment:** Arcade Experiment Lab\n\n{}",
                "Reorder the same four artists. ".repeat(240)
            )
        };
        assert!(script.chars().count() > 5000);
        let direction = "Use a pixel display with tactile tiles.".to_owned();
        let saved = prepare_script(
            &root,
            script.clone(),
            direction.clone(),
            None,
            None,
            None,
            Some(store::ArtifactStyle::Flat),
            None,
        )
        .unwrap();
        assert_eq!(saved.scene.activity, "brief");
        assert_eq!(saved.scene.environment, "arcade");
        assert_eq!(saved.scene.aspect, "9:16");
        assert_eq!(saved.scene.resolution, 2160);
        assert_eq!(saved.scene.frames(), 1320);
        assert_eq!(saved.scene.brief.narration, script);
        assert_eq!(saved.scene.brief.direction, direction);
        assert_ne!(saved.scene.brief.title, "VISUAL COMMISSION 001");
        let retry = (saved.project.clone(), saved.revision.clone());
        let reopened = store::open(&root, &saved.project).unwrap();
        assert_eq!(reopened.scene.brief.narration, script);
        let updated = prepare_script(
            &root,
            script.clone(),
            "Keep a stable result frame.".into(),
            None,
            Some(retry.clone()),
            None,
            None,
            None,
        )
        .unwrap();
        assert_eq!(
            updated.scene.artifact_style,
            Some(store::ArtifactStyle::Flat)
        );
        assert_eq!(updated.project, saved.project);
        assert_ne!(updated.revision, saved.revision);
        assert!(prepare_script(
            &root,
            script,
            direction,
            None,
            Some(retry),
            None,
            None,
            None
        )
        .is_err());
        assert_eq!(store::list(&root).unwrap(), vec![saved.project]);
        fs::remove_dir_all(root).unwrap();
    }
}
