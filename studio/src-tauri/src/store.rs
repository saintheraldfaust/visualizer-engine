use crate::layers::LayerEdits;
use crate::program::Program;
use crate::references::{self, Reference};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};

pub type StudioResult<T> = Result<T, String>;
pub const SCRIPT_LIMIT: usize = 24_000;
pub const DIRECTION_LIMIT: usize = 8_000;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Rate {
    numerator: u32,
    denominator: u32,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Headings {
    portrait: Vec<String>,
    landscape: Vec<String>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Brief {
    pub project_id: String,
    pub script_segment_id: String,
    pub(crate) narration: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub title: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub direction: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub references: Vec<Reference>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(default, rename_all = "camelCase")]
pub struct AcousticSettings {
    frequency: f64,
    noise_gain: f64,
    anti_noise_gain: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    ending: Option<EndingText>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
struct EndingText {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    world: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    listener: Option<String>,
}

impl Default for AcousticSettings {
    fn default() -> Self {
        Self {
            frequency: 2.0,
            noise_gain: 1.0,
            anti_noise_gain: 1.0,
            ending: None,
        }
    }
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub assets: Vec<crate::assets::Asset>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub artifact_style: Option<ArtifactStyle>,
    pub schema_version: u32,
    pub activity: String,
    pub environment: String,
    pub seed: u32,
    #[serde(default = "default_phase")]
    pub mismatch: u32,
    #[serde(default)]
    pub acoustic: AcousticSettings,
    #[serde(default, skip_serializing_if = "LayerEdits::is_empty")]
    pub layer_edits: LayerEdits,
    #[serde(default = "default_text")]
    pub last_word: String,
    pub heading: Headings,
    pub brief: Brief,
    #[serde(default)]
    pub program: Option<Program>,
    #[serde(default = "default_duration")]
    pub duration_seconds: f64,
    #[serde(default = "default_aspect")]
    pub aspect: String,
    #[serde(default)]
    pub fps: Rate,
    #[serde(default = "default_resolution")]
    pub resolution: u32,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub directing_note: String,
}

fn default_resolution() -> u32 {
    1080
}

fn default_text() -> String {
    "METHOD.".into()
}
fn default_phase() -> u32 {
    135
}
fn default_duration() -> f64 {
    8.0
}
fn default_aspect() -> String {
    "9:16".into()
}
impl Rate {
    pub fn film() -> Self {
        Self { numerator: 24, denominator: 1 }
    }
}
impl Default for Rate {
    fn default() -> Self {
        Self {
            numerator: 30,
            denominator: 1,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ArtifactStyle {
    Flat,
    Dimensional,
}

impl Default for Scene {
    fn default() -> Self {
        Self {
            schema_version: 1,
            activity: "shuffle".into(),
            environment: "arcade".into(),
            artifact_style: None,
            assets: Vec::new(),
            seed: 27,
            mismatch: default_phase(),
            acoustic: AcousticSettings::default(),
            layer_edits: LayerEdits::default(),
            last_word: default_text(),
            heading: Headings {
                portrait: vec!["DOES THIS LOOK".into(), "RANDOM?".into()],
                landscape: vec!["DOES THIS".into(), "LOOK".into(), "RANDOM?".into()],
            },
            brief: Brief {
                project_id: "shuffle-research".into(),
                script_segment_id: "experimental-cluster".into(),
                narration: "A uniform shuffle can put several tracks by the same artist in a row."
                    .into(),
                title: String::new(),
                direction: String::new(),
                references: Vec::new(),
            },
            duration_seconds: default_duration(),
            aspect: default_aspect(),
            fps: Rate::default(),
            resolution: default_resolution(),
            directing_note: String::new(),
            program: None,
        }
    }
}

pub fn identifier(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 80
        && value.as_bytes()[0].is_ascii_alphanumeric()
        && value
            .bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
}

// Only interpret time as a delivery instruction in a request context. A
// narrated event ("the ball drops in 4 seconds") has its own timing.
#[cfg(test)]
pub fn requested_duration(text: &str) -> Option<f64> {
    let lower = text.to_ascii_lowercase().replace(['-', '–'], " ");
    let media = [
        "video",
        "animation",
        "shot",
        "clip",
        "explainer",
        "sequence",
        "film",
        "countdown",
        "intro",
        "outro",
        "reel",
        "loop",
        "promo",
        "teaser",
    ];
    for line in lower.lines() {
        let words: Vec<_> = line
            .split_whitespace()
            .map(|w| w.trim_matches(|c: char| !c.is_ascii_alphanumeric()))
            .filter(|w| !w.is_empty())
            .collect();
        for (i, word) in words.iter().enumerate() {
            let number = word.trim_end_matches(|c: char| c.is_ascii_alphabetic());
            let n = if *word == "one" {
                1.0
            } else if let Ok(n) = number.parse::<f64>() {
                n
            } else {
                continue;
            };
            let (unit, next) = if number.len() == word.len() || *word == "one" {
                (words.get(i + 1).copied().unwrap_or(""), i + 2)
            } else {
                (&word[number.len()..], i + 1)
            };
            let seconds = match unit {
                "min" | "mins" | "minute" | "minutes" => n * 60.0,
                "s" | "sec" | "secs" | "second" | "seconds" => n,
                _ => continue,
            };
            if !(3.0..=600.0).contains(&seconds) {
                continue;
            }
            let before = &words[..i];
            let request = before.iter().any(|w| {
                media.contains(w)
                    || matches!(
                        *w,
                        "explain"
                            | "show"
                            | "animate"
                            | "visualize"
                            | "demonstrate"
                            | "compare"
                            | "illustrate"
                            | "summarize"
                            | "introduce"
                            | "make"
                            | "generate"
                            | "create"
                            | "produce"
                    )
            });
            if words.get(next).is_some_and(|w| media.contains(w))
                || matches!(
                    before.last(),
                    Some(&"duration" | &"runtime" | &"last" | &"lasting")
                )
                || (matches!(before.last(), Some(&"in" | &"for" | &"to" | &"over"))
                    && (request || i == 1))
                || (request && words.get(next) == Some(&"long"))
                || (i == 0 && next == words.len())
            {
                return Some(seconds);
            }
        }
    }
    None
}

impl Scene {
    pub fn new_brief(project: &str) -> Self {
        Self {
            schema_version: 1,
            activity: "brief".into(),
            environment: "arcade".into(),
            artifact_style: None,
            assets: Vec::new(),
            seed: 0,
            mismatch: default_phase(),
            acoustic: AcousticSettings::default(),
            layer_edits: LayerEdits::default(),
            last_word: default_text(),
            heading: Headings {
                portrait: Vec::new(),
                landscape: Vec::new(),
            },
            brief: Brief {
                project_id: project.into(),
                script_segment_id: "shot-01".into(),
                narration: String::new(),
                title: String::new(),
                direction: String::new(),
                references: Vec::new(),
            },
            program: None,
            duration_seconds: default_duration(),
            aspect: default_aspect(),
            fps: Rate::default(),
            resolution: default_resolution(),
            directing_note: String::new(),
        }
    }

    #[cfg(test)]
    pub fn set_script(&mut self, title: String, script: String, direction: String) {
        // A structured duration below still takes precedence.
        if let Some(seconds) =
            requested_duration(&script).or_else(|| requested_duration(&direction))
        {
            self.duration_seconds = seconds;
        }
        for line in script.lines().take(24) {
            let Some((field, value)) = line.trim().split_once(':') else {
                continue;
            };
            let value = value.trim_matches(|c: char| c == '*' || c.is_whitespace());
            match field.trim_matches('*').to_ascii_lowercase().as_str() {
                "aspect ratio" | "format" => {
                    if let Some(aspect @ ("9:16" | "16:9")) = value.split_whitespace().next() {
                        self.aspect = aspect.into();
                    }
                }
                "resolution" => {
                    let dimensions: Vec<_> = value.split(['×', 'x', 'X']).map(str::trim).collect();
                    if dimensions == ["2160", "3840"] || dimensions == ["3840", "2160"] {
                        self.resolution = 2160;
                    } else if dimensions == ["1080", "1920"] || dimensions == ["1920", "1080"] {
                        self.resolution = 1080;
                    }
                }
                "frame rate" => {
                    if let Some(number) = value.split_whitespace().next() {
                        let rate = match number {
                            "23.976" => Some((24000, 1001)),
                            "29.97" => Some((30000, 1001)),
                            "59.94" => Some((60000, 1001)),
                            _ => number
                                .parse::<u32>()
                                .ok()
                                .filter(|n| matches!(n, 24 | 25 | 30 | 50 | 60))
                                .map(|n| (n, 1)),
                        };
                        if let Some((numerator, denominator)) = rate {
                            self.fps = Rate {
                                numerator,
                                denominator,
                            };
                        }
                    }
                }
                "target duration" | "duration" => {
                    let range = value.split(|c: char| !c.is_ascii_digit() && c != '.');
                    if let Some(duration) = range.filter_map(|n| n.parse::<f64>().ok()).last() {
                        if (3.0..=600.0).contains(&duration) {
                            self.duration_seconds = duration;
                        }
                    }
                }
                "environment" => match value.to_ascii_lowercase().as_str() {
                    "arcade experiment lab" => self.environment = "arcade".into(),
                    "graph paper workshop"
                    | "graph-paper workshop"
                    | "blue graph paper"
                    | "graph paper" => self.environment = "workshop".into(),

                    _ => {}
                },
                _ => {}
            }
        }
        self.brief.title = title;
        self.brief.narration = script;
        self.brief.direction = direction;
    }

    pub fn is_brief(&self) -> bool {
        self.activity == "brief"
    }

    pub fn require_composition(&self) -> StudioResult<()> {
        if self.is_brief() {
            return Err("Create or import a composition first.".into());
        }
        self.validate()
    }

    pub fn attach_to_brief(mut self, source: &Scene) -> Self {
        if source.is_brief() {
            self.brief = source.brief.clone();
            self.artifact_style = source.artifact_style.or(self.artifact_style);
            self.assets = source.assets.clone();
            self.duration_seconds = source.duration_seconds;
            self.aspect = source.aspect.clone();
            self.fps = source.fps.clone();
            self.resolution = source.resolution;
        }
        self
    }

    pub fn validate(&self) -> StudioResult<()> {
        crate::assets::validate_selection(&self.assets)?;
        self.layer_edits.validate()?;
        references::validate(&self.brief.references)?;
        if self.schema_version != 1
            || !matches!(
                self.activity.as_str(),
                "brief"
                    | "shuffle"
                    | "shuffle-comparison"
                    | "bank"
                    | "voice"
                    | "anc"
                    | "anc-explainer"
                    | "custom"
                    | "text"
                    | "character"
                    | "network"
            )
        {
            return Err("This studio release supports version 1 study packages.".into());
        }
        let allowed_environment = match self.activity.as_str() {
            // Older saved sketches with systems-dark open in the Arcade player.
            "custom" if matches!(self.environment.as_str(), "systems-dark" | "crt" | "handheld" | "circuit") => true,
            "brief" | "shuffle" | "custom" => {
                matches!(self.environment.as_str(), "arcade" | "workshop" | "exhibit")
            }
            "shuffle-comparison" => self.environment == "arcade",
            "bank" => matches!(
                self.environment.as_str(),
                "transfer-relay" | "systems-dark" | "systems-light"
            ),
            "voice" | "character" => self.environment == "workshop",
            "network" => self.environment == "systems-light",
            "text" => {
                self.environment == "editorial"
                    && (1..=14).contains(&self.last_word.chars().count())
            }
            "anc" | "anc-explainer" => self.environment == "terminal" && self.mismatch <= 180,
            _ => false,
        };
        if !allowed_environment || !matches!(self.aspect.as_str(), "9:16" | "16:9") {
            return Err("Choose an available environment and aspect.".into());
        }
        if self.activity == "anc-explainer"
            && (!(0.5..=5.0).contains(&self.acoustic.frequency)
                || !(0.0..=1.5).contains(&self.acoustic.noise_gain)
                || !(0.0..=1.5).contains(&self.acoustic.anti_noise_gain))
        {
            return Err("Choose a frequency of 0.5–5 cycles and signal gains of 0–1.5.".into());
        }
        if let Some(ending) = &self.acoustic.ending {
            let lines = [ending.world.as_deref(), ending.listener.as_deref()];
            if lines.into_iter().flatten().any(|line| {
                line.encode_utf16().count() > 60
                    || line.chars().any(char::is_control)
                    || line.contains(['\u{2028}', '\u{2029}'])
            }) {
                return Err("Use up to 60 characters of single-line text per ending line.".into());
            }
        }
        if !(3.0..=600.0).contains(&self.duration_seconds)
            || !matches!(
                (self.fps.numerator, self.fps.denominator),
                (24 | 25 | 30 | 50 | 60, 1) | (24_000 | 30_000 | 60_000, 1001)
            )
        {
            return Err("Choose a duration of 3–600 seconds and a supported frame rate.".into());
        }
        if !identifier(&self.brief.project_id) || !identifier(&self.brief.script_segment_id) {
            return Err("The source project or segment ID is invalid.".into());
        }
        if self.brief.narration.chars().count() > SCRIPT_LIMIT {
            return Err("Keep the script within 24,000 characters.".into());
        }
        if self.brief.direction.chars().count() > DIRECTION_LIMIT {
            return Err("Keep the visual direction within 8,000 characters.".into());
        }
        if !matches!(self.resolution, 1080 | 2160) {
            return Err("Choose a 1080p or 4K output profile.".into());
        }
        if self.is_brief() {
            if self.program.is_some() {
                return Err("Save the drawing program as a custom composition.".into());
            }
            return Ok(());
        }
        if self.activity == "custom" {
            return self
                .program
                .as_ref()
                .ok_or("The custom scene has no drawing program.")?
                .validate();
        }
        for (lines, count, max) in [
            (&self.heading.portrait, 2, 14),
            (&self.heading.landscape, 3, 10),
        ] {
            if lines.len() != count
                || lines.iter().any(|line| {
                    line.is_empty()
                        || line.len() > max
                        || !line.bytes().all(|c| {
                            c.is_ascii_uppercase() || c.is_ascii_digit() || b" -!?".contains(&c)
                        })
                })
            {
                return Err(
                    "Use two portrait and three landscape headings with short uppercase lines."
                        .into(),
                );
            }
        }
        Ok(())
    }

    pub fn frames(&self) -> u32 {
        (self.duration_seconds * f64::from(self.fps.numerator) / f64::from(self.fps.denominator)
            + 1e-9)
            .floor() as u32
    }
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub project: String,
    pub revision: String,
    pub scene: Scene,
}

static COUNTER: AtomicU64 = AtomicU64::new(0);
pub fn unique_id(prefix: &str) -> String {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    format!(
        "{prefix}-{now}-{}-{}",
        std::process::id(),
        COUNTER.fetch_add(1, Ordering::Relaxed)
    )
}

pub fn error(e: impl std::fmt::Display) -> String {
    e.to_string()
}

pub fn sha256_hex(bytes: impl AsRef<[u8]>) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

pub fn read_json<T: serde::de::DeserializeOwned>(path: &Path) -> StudioResult<T> {
    let file = fs::File::open(path).map_err(error)?;
    if file.metadata().map_err(error)?.len() > 256 * 1024 {
        return Err("The imported JSON file is too large.".into());
    }
    serde_json::from_reader(file).map_err(error)
}

pub fn write_json(path: &Path, data: &impl Serialize) -> StudioResult<()> {
    let encoded = serde_json::to_vec_pretty(data).map_err(error)?;
    if encoded.len() + 1 > 256 * 1024 {
        return Err("The JSON document exceeds 256 KiB.".into());
    }
    let temporary = path.with_extension(unique_id("pending"));
    let result = (|| {
        let mut file = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&temporary)
            .map_err(error)?;
        file.write_all(&encoded).map_err(error)?;
        file.write_all(b"\n").map_err(error)?;
        file.sync_all().map_err(error)?;
        fs::rename(&temporary, path).map_err(error)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

fn folder(root: &Path, project: &str) -> StudioResult<PathBuf> {
    if !identifier(project) {
        return Err("Invalid project ID.".into());
    }
    Ok(root.join(project))
}

pub fn save(
    root: &Path,
    project: &str,
    scene: Scene,
    expected: Option<&str>,
) -> StudioResult<Snapshot> {
    scene.validate()?;
    let directory = folder(root, project)?;
    let pointer = directory.join("current.json");
    if let Some(expected) = expected {
        let current: Snapshot = read_json(&pointer)?;
        if current.revision != expected {
            return Err("The project changed. Reopen it before saving.".into());
        }
    }
    let versions = directory.join("revisions");
    fs::create_dir_all(&versions).map_err(error)?;
    let revision = unique_id("r");
    let snap = Snapshot {
        project: project.into(),
        revision: revision.clone(),
        scene,
    };
    write_json(&versions.join(format!("{revision}.json")), &snap)?;
    write_json(&pointer, &snap)?;
    Ok(snap)
}

pub fn list(root: &Path) -> StudioResult<Vec<String>> {
    let mut names: Vec<_> = fs::read_dir(root)
        .map_err(error)?
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().into_string().ok()?;
            (identifier(&name) && entry.path().join("current.json").is_file()).then_some(name)
        })
        .collect();
    names.sort();
    Ok(names)
}

pub fn open(root: &Path, project: &str) -> StudioResult<Snapshot> {
    let snap: Snapshot = read_json(&folder(root, project)?.join("current.json"))?;
    snap.scene.validate()?;
    Ok(snap)
}

pub fn revisions(root: &Path, project: &str) -> StudioResult<Vec<String>> {
    let path = folder(root, project)?.join("revisions");
    let mut keys: Vec<_> = fs::read_dir(path)
        .map_err(error)?
        .flatten()
        .filter_map(|file| {
            let name = file.file_name().into_string().ok()?;
            let id = name.strip_suffix(".json")?;
            identifier(id).then(|| id.to_owned())
        })
        .collect();
    keys.sort_by(|a, b| b.cmp(a));
    Ok(keys)
}

pub fn revision(root: &Path, project: &str, revision: &str) -> StudioResult<Snapshot> {
    if !identifier(revision) {
        return Err("Invalid revision ID.".into());
    }
    let snap: Snapshot = read_json(
        &folder(root, project)?
            .join("revisions")
            .join(format!("{revision}.json")),
    )?;
    snap.scene.validate()?;
    Ok(snap)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_reopens_and_recovers_immutable_revision() {
        let root = std::env::temp_dir().join(unique_id("visualizer-store"));
        fs::create_dir(&root).unwrap();
        let initial = save(&root, "shuffle", Scene::default(), None).unwrap();
        let mut edited = initial.scene.clone();
        edited.seed = 15;
        edited.aspect = "16:9".into();
        let saved = save(&root, "shuffle", edited.clone(), Some(&initial.revision)).unwrap();
        assert_eq!(open(&root, "shuffle").unwrap().scene.seed, 15);
        assert_eq!(
            revision(&root, "shuffle", &initial.revision)
                .unwrap()
                .scene
                .seed,
            27
        );
        assert!(save(&root, "shuffle", edited.clone(), Some(&initial.revision)).is_err());
        edited.heading.portrait = vec!["INVALID".into()];
        assert!(save(&root, "shuffle", edited, Some(&saved.revision)).is_err());
        assert_eq!(open(&root, "shuffle").unwrap().revision, saved.revision);
        assert_eq!(list(&root).unwrap(), vec!["shuffle"]);
        fs::remove_dir_all(root).unwrap();
    }
}

#[cfg(test)]
mod example_tests {
    use super::*;

    #[test]
    fn request_length_can_follow_the_subject() {
        for (prompt, seconds) in [
            (
                "Show a seed sprouting into a sunflower in 12 seconds. Show roots too.",
                12.,
            ),
            ("Animate a clock over 9 seconds", 9.),
            ("Create a 6 second countdown from 5 to 1", 6.),
            ("A 7-second intro for my channel", 7.),
            ("Make a 15s reel about trains", 15.),
            ("Compare two routes in 20s", 20.),
            ("Explain compounding in 30s.", 30.),
            ("Make a video about rivers in one minute!", 60.),
            ("An 80 second video", 80.),
            ("A 12.5-second clip", 12.5),
            ("Generate an animation lasting 15 secs.", 15.),
        ] {
            assert_eq!(requested_duration(prompt), Some(seconds));
        }
        for line in [
            "The ball drops in 4 seconds.",
            "24 hours in a day",
            "A 601 second video",
        ] {
            assert_eq!(requested_duration(line), None);
        }
        let mut shot = Scene::new_brief("test");
        shot.set_script("Test".into(), "An intro".into(), "Make it last 25s.".into());
        assert_eq!(shot.duration_seconds, 25.);
        shot.set_script(
            "Test".into(),
            "Explain sound in 15s.\nDuration: 20 seconds".into(),
            String::new(),
        );
        assert_eq!(shot.duration_seconds, 20.);
    }

    #[test]
    fn launch_and_custom_packages_compile_with_authored_profiles() {
        let examples = Path::new(env!("CARGO_MANIFEST_DIR")).join("../examples");
        for name in [
            "shuffle",
            "bank",
            "voice",
            "anc",
            "graphic-sequence",
            "earth-mars",
            "gdp",
            "text",
            "character",
            "network",
        ] {
            let mut scene: Scene = read_json(&examples.join(format!("{name}.scene.json"))).unwrap();
            scene.validate().unwrap();
            scene.aspect = "16:9".into();
            scene.validate().unwrap();
            assert_eq!(scene.frames(), (scene.duration_seconds * 30.0) as u32);
        }
        let mut broken: serde_json::Value =
            read_json(&examples.join("graphic-sequence.scene.json")).unwrap();
        broken["program"]["portrait"][1]["id"] = broken["program"]["portrait"][0]["id"].clone();
        let rejected: Scene = serde_json::from_value(broken).unwrap();
        assert!(rejected.validate().is_err());
    }
}

#[cfg(test)]
mod brief_project_tests {
    use super::*;

    #[test]
    fn new_project_reopens_as_a_brief_and_attaches_a_composition() {
        let root = std::env::temp_dir().join(unique_id("visualizer-brief-project"));
        let mut brief = Scene::new_brief("real-shot");
        assert!(brief.brief.narration.is_empty());
        assert!(brief.heading.portrait.is_empty());
        brief.aspect = "16:9".into();
        brief.brief.narration = "Make the transfer instruction visible.".into();
        let first = save(&root, "real-shot", brief, None).unwrap();

        let reopened = open(&root, "real-shot").unwrap();
        assert!(reopened.scene.is_brief());
        assert!(reopened.scene.require_composition().is_err());

        let composition: Scene =
            serde_json::from_str(include_str!("../../examples/bank.scene.json")).unwrap();
        let attached = composition.attach_to_brief(&reopened.scene);
        attached.require_composition().unwrap();
        assert_eq!(attached.brief.project_id, "real-shot");
        assert_eq!(
            attached.brief.narration,
            "Make the transfer instruction visible."
        );
        assert_eq!(attached.aspect, "16:9");
        save(&root, "real-shot", attached, Some(&first.revision)).unwrap();
        assert_eq!(open(&root, "real-shot").unwrap().scene.activity, "bank");
        assert!(revision(&root, "real-shot", &first.revision)
            .unwrap()
            .scene
            .is_brief());
        fs::remove_dir_all(root).unwrap();
    }
}
