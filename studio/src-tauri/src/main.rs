mod agent;
mod assets;
mod layers;
mod program;
mod references;
mod sequence;
mod store;
mod worker;

use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use store::{error, identifier, read_json, write_json, Scene, Snapshot, StudioResult};
use tauri::{ipc::Channel, path::BaseDirectory, Manager, State};

struct Studio {
    projects: PathBuf,
    assets: PathBuf,
    runtime: PathBuf,
    creative: PathBuf,
    agents: PathBuf,
    references: PathBuf,
    jobs: PathBuf,
    write_lock: Mutex<()>,
    preview: Arc<Mutex<Option<worker::Preview>>>,
    generation: Mutex<Option<Arc<AtomicBool>>>,
}

#[tauri::command]
fn projects(state: State<Studio>) -> StudioResult<Vec<String>> {
    store::list(&state.projects)
}

#[tauri::command]
fn new_project(state: State<Studio>, name: String) -> StudioResult<Snapshot> {
    let _guard = state.write_lock.lock().map_err(error)?;
    if !identifier(&name) {
        return Err("Use lowercase letters, numbers and dashes for the project ID.".into());
    }
    if state.projects.join(&name).exists() {
        return Err("That project already exists.".into());
    }
    store::save(&state.projects, &name, Scene::new_brief(&name), None)
}

const EXAMPLES: &[(&str, &str, &str)] = &[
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
    store::save(&state.projects, &project, scene, Some(&expected))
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
    job: String,
) -> StudioResult<Value> {
    let snapshot = store::revision(&state.projects, &project, &revision)?;
    snapshot.scene.require_composition()?;
    let runtime = state.runtime.clone();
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
            let output=directory.join(format!("{}-{export}.{ext}",snapshot.project));
            let input=json!({"scene":snapshot.scene,"output":output,"codec":codec,"resolution":resolution,"ffmpeg":ffmpeg,"ffprobe":ffprobe,"control":control});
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

#[tauri::command]
fn creative_path(state: State<Studio>) -> PathBuf {
    state.creative.clone()
}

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

#[tauri::command]
fn prepare_generation(
    state: State<Studio>,
    script: String,
    direction: String,
    references: Option<Vec<references::Reference>>,
    source: Option<(String, String)>,
    environment: Option<String>,
    artifact_style: Option<store::ArtifactStyle>,
    assets: Option<Vec<assets::Asset>>,
) -> StudioResult<Snapshot> {
    let _guard = state.write_lock.lock().map_err(error)?;
    prepare_script(
        &state.projects,
        script,
        direction,
        references,
        source,
        environment,
        artifact_style,
        assets,
    )
}

#[tauri::command]
async fn import_reference(
    state: State<'_, Studio>,
    upload: references::Upload,
) -> StudioResult<references::Reference> {
    let root = state.references.clone();
    tauri::async_runtime::spawn_blocking(move || references::import(&root, upload))
        .await
        .map_err(error)?
}

#[tauri::command]
fn reference_thumbnail(state: State<Studio>, id: String) -> StudioResult<String> {
    references::thumbnail(&state.references, &id)
}

#[tauri::command]
async fn generate_shot(
    state: State<'_, Studio>,
    project: String,
    revision: String,
    progress: Channel<Value>,
) -> StudioResult<Value> {
    let source = store::open(&state.projects, &project)?;
    if source.revision != revision || !source.scene.is_brief() {
        return Err("This draft changed. Reopen it before generating.".into());
    }
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut active = state.generation.lock().map_err(error)?;
        if active.is_some() {
            return Err("A shot is already generating in this window.".into());
        }
        *active = Some(Arc::clone(&stop));
    }
    let result = run_codex(
        &state,
        source.scene,
        String::new(),
        Some(progress.clone()),
        Arc::clone(&stop),
    )
    .await;
    let mut active = state.generation.lock().map_err(error)?;
    *active = None;
    if stop.load(Ordering::Relaxed) {
        return Err("Generation stopped. Your script is saved.".into());
    }
    let result = result?;
    let scene: Scene = serde_json::from_value(result["scene"].clone()).map_err(error)?;
    scene.require_composition()?;
    let _ = progress.send(json!({"stage":"saving"}));
    let _guard = state.write_lock.lock().map_err(error)?;
    let saved = store::save(&state.projects, &project, scene, Some(&revision))?;
    Ok(json!({"snapshot":saved,"note":result["note"]}))
}

#[tauri::command]
fn stop_generation(state: State<Studio>) -> StudioResult<bool> {
    let active = state.generation.lock().map_err(error)?;
    if let Some(stop) = active.as_ref() {
        stop.store(true, Ordering::Relaxed);
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn codex_connection() -> StudioResult<Value> {
    tauri::async_runtime::spawn_blocking(|| {
        let path = worker::codex_executable()?;
        let login = std::process::Command::new(&path)
            .args(["login", "status"])
            .output()
            .map_err(error)?;
        let status = format!(
            "{} {}",
            String::from_utf8_lossy(&login.stdout),
            String::from_utf8_lossy(&login.stderr)
        )
        .to_ascii_lowercase();
        let account = if !login.status.success() {
            "Sign-in required"
        } else if status.contains("chatgpt") {
            "Signed in with ChatGPT"
        } else if status.contains("api key") {
            "Signed in with an API key"
        } else {
            "Signed in"
        };
        Ok(json!({"path":path,"label":worker::codex_label(&path),"account":account}))
    })
    .await
    .map_err(error)?
}

async fn run_codex(
    state: &Studio,
    scene: Scene,
    request: String,
    progress: Option<Channel<Value>>,
    stop: Arc<AtomicBool>,
) -> StudioResult<Value> {
    scene.validate()?;
    let creative = state.creative.clone();
    let agents = state.agents.clone();
    let runtime = state.runtime.clone();
    let references = state.references.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let codex = worker::codex_executable()?;
        if let Some(channel) = &progress {
            let _ = channel.send(
                json!({"stage":"connecting","path":codex,"label":worker::codex_label(&codex)}),
            );
        }
        let feedback = Arc::new(agent::RunFeedback::new(stop, move |stage| {
            if let Some(channel) = &progress {
                let _ = channel.send(json!({"stage":stage}));
            }
        }));
        agent::commission(
            Some(&runtime),
            &codex,
            &creative,
            &agents,
            &references,
            scene,
            &request,
            &feedback,
        )
    })
    .await
    .map_err(error)?
}

#[tauri::command]
async fn commission(
    state: State<'_, Studio>,
    mut scene: Scene,
    request: String,
    confirmed: bool,
    references: Option<Vec<references::Reference>>,
) -> StudioResult<Value> {
    if !confirmed {
        return Err("Review the brief before choosing to send it to Codex.".into());
    }
    if let Some(references) = references {
        scene.brief.references = references;
    }
    if request.chars().count() > 1500 {
        return Err("Keep the art direction request under 1,500 characters.".into());
    }
    if request.trim().is_empty() && !scene.is_brief() && scene.brief.references.is_empty() {
        return Err("Enter a visual direction or add a reference image.".into());
    }
    run_codex(
        &state,
        scene,
        request,
        None,
        Arc::new(AtomicBool::new(false)),
    )
    .await
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            let projects = data.join("projects");
            let creative = data.join("creative");
            let agents = data.join("agent-runs");
            let assets = data.join("asset-library");
            fs::create_dir_all(&assets)?;
            let jobs = data.join("export-jobs");
            let references = data.join("references");
            for path in [&projects, &creative, &agents, &jobs, &references] {
                fs::create_dir_all(path)?;
            }
            let baked = app.path().resolve("creative", BaseDirectory::Resource)?;
            for item in fs::read_dir(&baked)? {
                let item = item?;
                let out = creative.join(item.file_name());
                if !item.file_type()?.is_file() {
                    continue;
                }
                let mut outdated = false;
                if out.is_file() {
                    let active = fs::read(&out)?;
                    for version in ["r0.1", "r0.2"] {
                        let prior = baked.join("previous").join(version).join(item.file_name());
                        if prior.is_file() && fs::read(prior)? == active {
                            outdated = true;
                            break;
                        }
                    }
                }
                if !out.exists() || outdated {
                    fs::copy(item.path(), out)?;
                }
            }
            let runtime = app.path().resolve("runtime", BaseDirectory::Resource)?;
            app.manage(Studio {
                assets,
                projects,
                runtime,
                creative,
                agents,
                references,
                jobs,
                write_lock: Mutex::new(()),
                preview: Arc::new(Mutex::new(None)),
                generation: Mutex::new(None),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            assets::asset_library,
            assets::resolve_asset,
            assets::design_asset,
            projects,
            new_project,
            examples,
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
            creative_path,
            prepare_generation,
            import_reference,
            reference_thumbnail,
            codex_connection,
            generate_shot,
            stop_generation,
            commission
        ])
        .run(tauri::generate_context!())
        .expect("Could not launch Visualizer Engine");
}

#[cfg(test)]
mod workflow_tests {
    use super::*;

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
