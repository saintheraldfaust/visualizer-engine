use crate::{
    agent,
    store::{error, read_json, sha256_hex, unique_id, write_json, StudioResult},
    worker, Studio,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    path::Path,
    sync::{atomic::AtomicBool, Arc},
};
use tauri::State;

// Retired categories remain valid when opening saved scenes.
const TYPES: [&str; 8] = [
    "character",
    "narrative",
    "bubble",
    "artifact",
    "arrow",
    "connector",
    "pointer",
    "dot",
];

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Shape {
    paint: u8,
    points: Vec<u8>,
    #[serde(default)]
    geometry: Geometry,
    #[serde(default)]
    part: Part,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Geometry {
    #[default]
    Polygon,
    Oval,
    Box,
    Curve,
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Part {
    #[default]
    Body,
    Eye,
    Mouth,
    Foot,
    Hand,
    Dial,
}

impl Shape {
    fn valid(&self) -> bool {
        let p = &self.points;
        if self.paint > 5 || p.len() > 48 || p.iter().any(|&v| v > 100) {
            return false;
        }
        match self.geometry {
            Geometry::Oval | Geometry::Box => p.len() == 4 && p[2] > p[0] && p[3] > p[1],
            Geometry::Polygon | Geometry::Curve => {
                let step = if matches!(self.geometry, Geometry::Curve) {
                    4
                } else {
                    2
                };
                if p.len() < 6 || (p.len() - 2) % step != 0 {
                    return false;
                }
                let a = p[0] as i32;
                let b = p[1] as i32;
                let mut pairs = p
                    .chunks_exact(2)
                    .map(|v| (v[0] as i32 - a, v[1] as i32 - b));
                let Some((x, y)) = pairs.find(|&v| v != (0, 0)) else {
                    return false;
                };
                pairs.any(|(i, j)| x * j != i * y)
            }
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Asset {
    pub environment: String,
    pub kind: String,
    pub name: String,
    form: u8,
    color: u8,
    weight: u8,
    detail: u8,
    motion: u8,
    shapes: Vec<Shape>,
}

impl Asset {
    pub fn in_library(&self) -> bool {
        matches!(self.kind.as_str(), "character" | "narrative")
    }
    pub fn placement(&self) -> &str {
        match (self.kind.as_str(), self.form) {
            ("character", 7) => {
                "red-haired lady with glasses, bottom of sweater fixed to bottom edge of display"
            }
            ("character", 6) => "blue hat and pencil, floating head, free position",
            ("character", _) => "arcade character, free position",
            _ => "unboxed narrative text next to presenter",
        }
    }
    fn validate(&self) -> StudioResult<()> {
        if !matches!(self.environment.as_str(), "arcade" | "workshop")
            || !TYPES.contains(&self.kind.as_str())
            || self.name.trim().is_empty()
            || self.name.chars().count() > 48
            || self.name.chars().any(char::is_control)
            || self.form
                > match self.kind.as_str() {
                    "artifact" => 17,
                    "character" => 7,
                    "narrative" => 3,
                    _ => 5,
                }
            || (self.kind == "character" && self.form >= 6 && !self.shapes.is_empty())
            || (self.kind == "narrative" && self.detail > 2)
            || self.color > 5
            || !(1..=4).contains(&self.weight)
            || self.detail > 3
            || self.motion > if self.kind == "narrative" { 3 } else { 2 }
            || self.shapes.len() > 36
            || (!self.shapes.is_empty() && !matches!(self.kind.as_str(), "character" | "artifact"))
            || self.shapes.iter().any(|s| !s.valid())
        {
            return Err("Invalid asset design. Check its name and drawing settings.".into());
        }
        Ok(())
    }
}

pub fn validate_selection(items: &[Asset]) -> StudioResult<()> {
    let mut seen = std::collections::HashSet::new();
    for a in items {
        a.validate()?;
        if !seen.insert((&a.environment, &a.kind)) {
            return Err("Choose one design per type in each environment.".into());
        }
    }
    Ok(())
}

fn resolve(root: &Path, asset: &Asset) -> StudioResult<()> {
    asset.validate()?;
    if !asset.in_library() {
        return Err("Choose a character or narrative design.".into());
    }
    fs::create_dir_all(root).map_err(error)?;
    let key = sha256_hex(&format!(
        "{}:{}:{}",
        asset.environment,
        asset.kind,
        asset.name.trim().to_lowercase()
    ));
    let file = root.join(format!("{key}.json"));
    if file.exists() {
        return Err(
            "That name is already saved in this category. Choose another name to keep both.".into(),
        );
    }
    write_json(&file, asset)
}

#[tauri::command]
pub fn resolve_asset(state: State<Studio>, asset: Asset) -> StudioResult<()> {
    let _guard = state.write_lock.lock().map_err(error)?;
    resolve(&state.assets, &asset)
}

#[tauri::command]
pub fn asset_library(state: State<Studio>) -> StudioResult<Vec<Asset>> {
    let mut library = Vec::new();
    for entry in fs::read_dir(&state.assets).map_err(error)? {
        let file = entry.map_err(error)?.path();
        if file.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        let asset: Asset = read_json(&file)?;
        asset.validate()?;
        if asset.in_library() {
            library.push(asset);
        }
    }
    library.sort_by_key(|a| a.name.to_lowercase());
    Ok(library)
}

fn schema(kind: &str) -> Value {
    json!({"type":"object","additionalProperties":false,"required":["name","form","color","weight","detail","motion","shapes"],
      "properties":{
        "name":{"type":"string","minLength":1,"maxLength":48},
        "form":{"type":"integer","minimum":0,"maximum":if kind=="character"{7}else{3}},
        "color":{"type":"integer","minimum":0,"maximum":5},
        "weight":{"type":"integer","minimum":1,"maximum":4},
        "detail":{"type":"integer","minimum":0,"maximum":if kind=="narrative"{2}else{3}},
        "motion":{"type":"integer","minimum":0,"maximum":if kind=="narrative"{3}else{2}},
        "shapes":{"type":"array","maxItems":if kind=="narrative"{0}else{36},"items":{"type":"object","additionalProperties":false,"required":["paint","points","geometry","part"],"properties":{
          "geometry":{"type":"string","enum":["polygon","curve","oval","box"]},
          "part":{"type":"string","enum":["body","eye","mouth","foot","hand","dial"]},
          "paint":{"type":"integer","minimum":0,"maximum":5},
          "points":{"type":"array","minItems":4,"maxItems":48,"items":{"type":"integer","minimum":0,"maximum":100}}
        }}}
    }})
}

#[tauri::command]
pub async fn design_asset(
    state: State<'_, Studio>,
    base: Asset,
    direction: String,
    proof: Option<String>,
) -> StudioResult<Asset> {
    base.validate()?;
    if !base.in_library() {
        return Err("Choose a character or narrative design.".into());
    }
    if direction.trim().is_empty() || direction.len() > 4000 {
        return Err("Enter a short direction for Codex.".into());
    }
    let job = state.agents.join(unique_id("asset"));
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut active = state.generation.lock().map_err(error)?;
        if active.is_some() {
            return Err("Another generation is running.".into());
        }
        *active = Some(stop.clone());
    }
    let result =
        tauri::async_runtime::spawn_blocking(move || generate(&job, base, direction, proof, stop))
            .await;

    *state.generation.lock().map_err(error)? = None;
    result.map_err(error)?
}

fn generate(
    job: &Path,
    base: Asset,
    direction: String,
    proof: Option<String>,
    stop: Arc<AtomicBool>,
) -> StudioResult<Asset> {
    let program = worker::codex_executable()?;
    fs::create_dir_all(job).map_err(error)?;
    write_json(&job.join("response-schema.json"), &schema(&base.kind))?;
    let mut images = Vec::new();
    let critique = if let Some(data) = proof {
        if data.len() > 2_000_000 {
            return Err("Design preview is too large.".into());
        }
        let png = STANDARD.decode(data).map_err(error)?;
        if !png.starts_with(b"\x89PNG\r\n\x1a\n") {
            return Err("Invalid design preview.".into());
        }
        fs::write(job.join("study.png"), png).map_err(error)?;
        images.push("study.png".to_string());
        "You are the supervising illustrator reviewing this first pass. Inspect the attached three animation poses and small-size proof. Check silhouette, anatomy, optical balance, tangencies, unwanted gaps, readability against the actual background and legibility at thumbnail size. Correct visible faults in the returned design while keeping the brief, identity and palette. Preserve the draft unchanged if already successful. Sample lettering is just a fit test."
    } else {
        ""
    };
    let input = json!({"design":base,"direction":direction});
    let art = if base.kind == "narrative" {
        "Design unboxed narrative lettering like a retro game. Only text, never panels, borders, tails or bubbles. Form 0 Pixelify, 1 condensed Barlow, 2 Anton poster, 3 Space Mono. Motion 0 hold, 1 typewriter, 2 rise line by line, 3 word by word. Detail 0 center, 1 left, 2 right. Weight means size 1 small to 4 extra large. Return empty shapes."
    } else {
        "Create a game-like arcade character with crisp graphic contours and readable expression. Forms 0 cassette, 1 bolt, 2 invader, 3 ghost, 4 angular arcade cat, 5 star, 6 floating blue beanie head, 7 red-haired lady anchored at bottom of display. Preserve the two photographic cutouts as supplied. For built-ins use empty shapes. Unless a different character is requested keep a supplied photo form unchanged. Motion 0 still, 1 gentle, 2 lively. Weight is outline thickness 1 to 4. Detail 0 smile, 1 wink, 2 focused, 3 surprised. For custom art use form 0. For bespoke characters design in a square using up to 36 back-to-front filled shapes. Place the silhouette inside 6..94 on a 100 grid, y down. Use one dominant mass, a countershape and at most one tiny accent. Start with a clear silhouette, set consistent eye spacing, anchor feet to a common baseline, overlap joints, mirror repeated features exactly and reserve breathing room. Avoid a stack of outlined primitives. Build the contour in ink under the colored inset. Use true oval or box geometry with exactly [left,top,right,bottom] where right>left and bottom>top. For polygon supply at least three x,y pairs. For curve start with x,y then repeated groups of four numbers controlX,controlY,endX,endY (quadratic), closed automatically. No collinear shapes. Set part to body unless it should move independently. Eye blinks, mouth talks, foot stays planted, hand gestures, dial rotates around its own center. Paint 0 selected color, 1 black, 2 cream, 3 pink, 4 sky, 5 yellow. Avoid dark outer details on Arcade black or cream silhouettes on workshop blue. "
    };
    let prompt=format!("Refine one reusable visual asset for a retro neobrutalist pop player. Return a distinct short name and the design. Preserve choices outside the direction. Arcade has a black display, workshop pale blue graph paper. Color 0 follows subject, 1 yellow, 2 pink, 3 blue, 4 lime, 5 cream. {art} {critique} No tool use. Input: {input}");
    let feedback = Arc::new(agent::RunFeedback::new(stop, |_| {}));
    let mut proposal = agent::execute(&program, job, &prompt, &images, true, &feedback)?;
    proposal["environment"] = json!(base.environment);
    proposal["kind"] = json!(base.kind);
    let design: Asset = serde_json::from_value(proposal).map_err(error)?;
    design.validate()?;
    Ok(design)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "Uses the configured Codex provider with a synthetic brief"]
    fn live_asset_pair() {
        let root = std::env::temp_dir().join(unique_id("asset-check"));
        let docs = root.join("creative");
        fs::create_dir_all(&docs).unwrap();
        for file in [
            "visual-constitution.md",
            "motion-grammar.md",
            "environment-catalog.md",
            "typography-and-color.md",
            "owner-decisions.md",
            "anti-ai-art-direction.md",
        ] {
            fs::write(
                docs.join(file),
                "Retro neobrutalist player. Simple forms with bold lettering.",
            )
            .unwrap();
        }
        let mut scene = crate::store::Scene::new_brief("test-pair");
        scene.set_script("Demo".into(),"A 6 second video about sound waves. Show the selected character with narrative text explaining sound. Use kind astronaut for presenter, kind speech for the text, and a cue.".into(),String::new());
        let stop = Arc::new(AtomicBool::new(false));
        for (kind, direction) in [
            (
                "character",
                "Use the red-haired lady, form 7, anchored to the bottom.",
            ),
            ("narrative", "Yellow arcade typewriter text, centered."),
        ] {
            let base = Asset {
                environment: "arcade".into(),
                kind: kind.into(),
                name: "Draft".into(),
                form: 0,
                color: 0,
                weight: 2,
                detail: 0,
                motion: 1,
                shapes: vec![],
            };
            let item =
                generate(&root.join(kind), base, direction.into(), None, stop.clone()).unwrap();
            resolve(&root.join("library"), &item).unwrap();
            scene.assets.push(item);
        }
        let feedback = Arc::new(agent::RunFeedback::new(stop, |_| {}));
        let result = agent::commission(
            Some(&Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/runtime")),
            &worker::codex_executable().unwrap(),
            &docs,
            &root,
            &root,
            scene,
            "",
            &feedback,
        )
        .unwrap();
        let scene = &result["scene"];
        for layout in ["portrait", "landscape"] {
            for kind in ["astronaut", "speech"] {
                assert!(scene["program"][layout]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|m| m["kind"] == kind));
            }
        }
        let path = root.join("demo.json");
        write_json(&path, scene).unwrap();
        println!("Preview scene {}", path.display());
    }

    #[test]
    #[ignore = "Reviews an isolated character study using the configured Codex provider"]
    fn live_study_review() {
        let path = std::path::PathBuf::from(std::env::var("STUDY_DIR").unwrap());
        let base: Asset = read_json(&path.join("design.json")).unwrap();
        let proof = STANDARD.encode(fs::read(path.join("proof.png")).unwrap());
        let result=generate(&path.join(unique_id("review")),base,"Make a friendly yellow retro cassette character with a big smile, two big eyes and little feet.".into(),Some(proof),Arc::new(AtomicBool::new(false))).unwrap();
        write_json(&path.join("reviewed.json"), &result).unwrap();
    }

    #[test]
    fn checks_geometry_and_reads_older_designs() {
        let valid = |geometry: &str, points: Vec<u8>| {
            let shape: Shape =
                serde_json::from_value(json!({"geometry":geometry,"paint":1,"points":points}))
                    .unwrap();
            shape.valid()
        };
        assert!(valid("oval", vec![5, 8, 40, 80]));
        assert!(!valid("box", vec![50, 8, 40, 80]));
        assert!(!valid("polygon", vec![1, 2, 3, 4, 5, 6]));
        assert!(valid("curve", vec![0, 0, 50, 50, 100, 0]));
        assert!(!valid("curve", vec![0, 0, 50, 50, 100, 0, 30, 40]));
        let legacy: Shape =
            serde_json::from_value(json!({"paint":0,"points":[0,0,20,10,0,10]})).unwrap();
        assert!(legacy.valid());
        let studies: Vec<Value> =
            serde_json::from_str(include_str!("../../src/player-studies.json")).unwrap();
        for mut entry in studies {
            entry["environment"] = json!("arcade");
            let design: Asset = serde_json::from_value(entry).unwrap();
            design.validate().unwrap();
        }
    }

    #[test]
    fn resolves_by_environment_type_and_name() {
        let dir = std::env::temp_dir().join(unique_id("library"));
        let mut a = Asset {
            environment: "arcade".into(),
            kind: "character".into(),
            name: "Pip".into(),
            form: 1,
            color: 0,
            weight: 2,
            detail: 1,
            motion: 1,
            shapes: vec![],
        };
        resolve(&dir, &a).unwrap();
        assert!(resolve(&dir, &a).is_err());
        let original = a.clone();
        a.name = "Pop".into();
        resolve(&dir, &a).unwrap();
        assert!(validate_selection(&[original.clone(), a.clone()]).is_err());
        a.name = "Pip".into();
        a.environment = "workshop".into();
        resolve(&dir, &a).unwrap();
        validate_selection(&[original, a.clone()]).unwrap();
        a.kind = "narrative".into();
        resolve(&dir, &a).unwrap();
        a.shapes.push(Shape {
            paint: 1,
            points: vec![0, 1, 2],
            geometry: Geometry::Polygon,
            part: Part::Body,
        });
        assert!(a.validate().is_err());
        fs::remove_dir_all(dir).unwrap();
    }
}
